
import { basename, extname } from "node:path";

import { validateConfig } from "../config/validateConfig.js";
import { createGeminiProvider } from "../providers/geminiProvider.js";
import { createPineconeProvider } from "../providers/pineconeProvider.js";
import { createMongoProvider } from "../storage/mongoProvider.js";

import { createSessionModel } from "../models/sessionModel.js";
import { createLeadModel } from "../models/leadModel.js";
import { createDocumentModel } from "../models/documentModel.js";

import { createDocumentRetrievalService } from "./documentRetrievalService.js";
import { createRagService } from "./ragService.js";
import { createIntentDetectionService } from "./intentDetectionService.js";
import { createCustomerContextService } from "./customerContextService.js";
import { createSessionService } from "./sessionService.js";
import { createLanguageService } from "./languageService.js";
import { createLeadCaptureService } from "./leadCaptureService.js";

import { processDocument as processDocumentFile } from "../documents/documentProcessor.js";

export async function createChatbot(userConfig = {}) {
  const config = validateConfig(userConfig);

  const gemini = createGeminiProvider({
    apiKey: config.geminiApiKey,
    model: config.geminiModel
  });

  const pinecone = createPineconeProvider({
    apiKey: config.pineconeApiKey,
    indexName: config.pineconeIndex,
    namespace: config.namespace
  });

  const mongo = createMongoProvider({
    uri: config.mongodbUri
  });

  const Session = createSessionModel(mongo.connection);
  const Lead = createLeadModel(mongo.connection);
  const Document = createDocumentModel(mongo.connection);

  const sessionService = createSessionService({ Session });

  const leadCaptureService = createLeadCaptureService({
    Lead,
    config: config.leadCapture
  });

  const documentRetrievalService = createDocumentRetrievalService({
    searchDocuments: pinecone.queryDocuments,
    defaults: config.rag
  });

  const ragService = createRagService({
    generateText: gemini.generateText,
    generateTextStream: gemini.generateTextStream,
    retrieveDocuments: documentRetrievalService.retrieveDocuments,
    config: config.rag
  });

  const intentDetectionService = createIntentDetectionService({
    generateText: gemini.generateText
  });

  const customerContextService = createCustomerContextService();
  const languageService = createLanguageService();

  async function initializeDatabase() {
    await mongo.connect();
    return true;
  }

  async function ask({
    question,
    sessionId,
    language,
    category,
    categories,
    customerContext,
    filter,
    systemPrompt,
    ...options
  } = {}) {
    if (typeof question !== "string" || !question.trim()) {
      throw new Error("A valid question is required.");
    }

    if (typeof sessionId !== "string" || !sessionId.trim()) {
      throw new Error("A valid sessionId is required.");
    }

    const session = await sessionService.getOrCreateSession({
      sessionId,
      language: language || "en",
      customerContext: customerContext || {}
    });

    const languageResult = languageService.resolveLanguage({
      message: question,
      preferredLanguage: session.language || language || "en"
    });

    const detectedLanguage = languageResult.language;

    const intentResult = intentDetectionService.detectIntent(question);

    let updatedContext = customerContextService.createInitialContext(
      session.customerContext || {}
    );

    if (intentResult.shouldRetrieve === false) {
      updatedContext = customerContextService.updateContext(
        updatedContext,
        intentResult
      );
    }

    await sessionService.addMessage({
      sessionId,
      role: "user",
      content: question
    });

    if (intentResult.shouldRetrieve === false) {
      await sessionService.updateSession({
        sessionId,
        updates: {
          language: detectedLanguage,
          customerContext: updatedContext
        }
      });

      const answer = "Got it. I've updated your preference.";

      await sessionService.addMessage({
        sessionId,
        role: "assistant",
        content: answer
      });

      return {
        success: true,
        intent: intentResult.intent,
        retrieved: false,
        answer,
        customerContext: updatedContext
      };
    }

    const result = await ragService.ask({
      question,
      category,
      categories,
      language: detectedLanguage,
      customerContext: updatedContext,
      chatHistory: session.messages || [],
      filter,
      systemPrompt,
      ...options
    });

    await sessionService.updateSession({
      sessionId,
      updates: {
        language: detectedLanguage,
        customerContext: updatedContext
      }
    });

    await sessionService.addMessage({
      sessionId,
      role: "assistant",
      content: result.answer
    });

    return {
      success: true,
      ...result,
      intent: intentResult.intent,
      retrieved: true,
      customerContext: updatedContext
    };
  }

  async function* askStream({
    question,
    sessionId,
    language,
    category,
    categories,
    customerContext,
    filter,
    systemPrompt,
    ...options
  } = {}) {
    if (typeof question !== "string" || !question.trim()) {
      throw new Error("A valid question is required.");
    }

    if (typeof sessionId !== "string" || !sessionId.trim()) {
      throw new Error("A valid sessionId is required.");
    }

    const session = await sessionService.getOrCreateSession({
      sessionId,
      language: language || "en",
      customerContext: customerContext || {}
    });

    const languageResult = languageService.resolveLanguage({
      message: question,
      preferredLanguage: session.language || language || "en"
    });

    const detectedLanguage = languageResult.language;

    const intentResult = intentDetectionService.detectIntent(question);

    let updatedContext = customerContextService.createInitialContext(
      session.customerContext || {}
    );

    if (intentResult.shouldRetrieve === false) {
      updatedContext = customerContextService.updateContext(
        updatedContext,
        intentResult
      );
    }

    await sessionService.addMessage({
      sessionId,
      role: "user",
      content: question
    });

    if (intentResult.shouldRetrieve === false) {
      await sessionService.updateSession({
        sessionId,
        updates: {
          language: detectedLanguage,
          customerContext: updatedContext
        }
      });

      const answer = "Got it. I've updated your preference.";

      await sessionService.addMessage({
        sessionId,
        role: "assistant",
        content: answer
      });

      yield {
        type: "chunk",
        text: answer
      };

      yield {
        type: "done",
        success: true,
        intent: intentResult.intent,
        retrieved: false,
        fallback: false,
        customerContext: updatedContext
      };

      return;
    }

    const stream = ragService.askStream({
      question,
      category,
      categories,
      language: detectedLanguage,
      customerContext: updatedContext,
      chatHistory: session.messages || [],
      filter,
      systemPrompt,
      ...options
    });

    let fullAnswer = "";
    let finalResult = null;

    for await (const event of stream) {
      if (event.type === "chunk") {
        if (typeof event.text === "string") {
          fullAnswer += event.text;

          yield {
            type: "chunk",
            text: event.text
          };
        }
      } else if (event.type === "done") {
        finalResult = event;
      }
    }

    if (!finalResult) {
      throw new Error("Streaming ended without a completion event.");
    }

    if (!fullAnswer.trim()) {
      throw new Error("The AI provider returned an empty response.");
    }

    await sessionService.updateSession({
      sessionId,
      updates: {
        language: detectedLanguage,
        customerContext: updatedContext
      }
    });

    await sessionService.addMessage({
      sessionId,
      role: "assistant",
      content: fullAnswer.trim()
    });

    yield {
      ...finalResult,
      type: "done",
      success: true,
      intent: intentResult.intent,
      retrieved: true,
      customerContext: updatedContext
    };
  }

  async function processDocument(documentOptions = {}) {
    const {
      filePath,
      documentId,
      category = "general",
      title,
      originalFileName
    } = documentOptions;

    if (!filePath || typeof filePath !== "string") {
      throw new Error("A valid filePath is required.");
    }

    if (
      typeof documentId !== "string" ||
      !documentId.trim()
    ) {
      throw new Error("A valid documentId is required.");
    }

    if (
      typeof category !== "string" ||
      !category.trim()
    ) {
      throw new Error("A valid document category is required.");
    }

    const cleanDocumentId = documentId.trim();
    const cleanCategory = category.trim();

    const fileName = originalFileName || basename(filePath);
    const fileType = extname(fileName).replace(".", "").toLowerCase();

    if (!fileType) {
      throw new Error("Unable to determine document file type.");
    }

    const existingDocument = await Document.findOne({
      documentId: cleanDocumentId
    });

    if (existingDocument) {
      throw new Error(
        `Document already exists with documentId: ${cleanDocumentId}`
      );
    }

    await Document.create({
      documentId: cleanDocumentId,
      title:
        typeof title === "string" && title.trim()
          ? title.trim()
          : basename(fileName, extname(fileName)),
      originalFileName: fileName,
      fileType,
      category: cleanCategory,
      status: "processing",
      chunkCount: 0,
      totalCharacters: 0
    });

    try {
const cleanTitle =
  typeof title === "string" && title.trim()
    ? title.trim()
    : basename(fileName, extname(fileName));

const result = await processDocumentFile({
  ...documentOptions,
  documentId: cleanDocumentId,
  category: cleanCategory,
  title: cleanTitle,
  saveChunks: async (chunks) => {
    await pinecone.upsertDocuments(chunks);
  }
});

      await Document.updateOne(
        { documentId: cleanDocumentId },
        {
          $set: {
            status: "indexed",
            chunkCount: result.totalChunks,
            totalCharacters: result.totalCharacters,
            errorMessage: null
          }
        }
      );

      return {
        success: true,
        ...result
      };
    } catch (error) {
      try {
        await Document.updateOne(
          { documentId: cleanDocumentId },
          {
            $set: {
              status: "failed",
              errorMessage: error.message
            }
          }
        );
      } catch (updateError) {
        error.message +=
          ` | Failed to update document status: ${updateError.message}`;
      }

      throw error;
    }
  }

  async function reindexDocument(documentOptions = {}) {
    const {
      documentId,
      filePath,
      category,
      title,
      originalFileName
    } = documentOptions;

    if (
      typeof documentId !== "string" ||
      !documentId.trim()
    ) {
      throw new Error("A valid documentId is required.");
    }

    if (!filePath || typeof filePath !== "string") {
      throw new Error("A valid filePath is required.");
    }

    const cleanDocumentId = documentId.trim();

    const existingDocument = await Document.findOne({
      documentId: cleanDocumentId
    });

    if (!existingDocument) {
      throw new Error(
        `Cannot re-index. Document not found: ${cleanDocumentId}`
      );
    }

    const cleanCategory = category ?? existingDocument.category;

    if (
      typeof cleanCategory !== "string" ||
      !cleanCategory.trim()
    ) {
      throw new Error("A valid document category is required.");
    }

    const fileName = originalFileName || basename(filePath);
    const fileType = extname(fileName).replace(".", "").toLowerCase();

    if (!fileType) {
      throw new Error("Unable to determine document file type.");
    }

    const cleanTitle =
      typeof title === "string" && title.trim()
        ? title.trim()
        : basename(fileName, extname(fileName));

    try {
      await Document.updateOne(
        { documentId: cleanDocumentId },
        {
          $set: {
            status: "processing",
            errorMessage: null
          }
        }
      );

      const result = await processDocumentFile({
        ...documentOptions,
        documentId: cleanDocumentId,
        category: cleanCategory,
        saveChunks: async (chunks) => {
          await pinecone.deleteDocumentsByDocumentId(
            cleanDocumentId
          );

          await pinecone.upsertDocuments(chunks);
        }
      });

      const updateResult = await Document.updateOne(
        { documentId: cleanDocumentId },
        {
          $set: {
            title: cleanTitle,
            originalFileName: fileName,
            fileType,
            category: cleanCategory,
            status: "indexed",
            chunkCount: result.totalChunks,
            totalCharacters: result.totalCharacters,
            errorMessage: null
          }
        }
      );

      if (updateResult.matchedCount !== 1) {
        throw new Error(
          "Document was indexed but its MongoDB record could not be updated."
        );
      }

      return {
        success: true,
        documentId: cleanDocumentId,
        reindexed: true,
        ...result
      };
    } catch (error) {
      try {
        await Document.updateOne(
          { documentId: cleanDocumentId },
          {
            $set: {
              status: "failed",
              errorMessage: error.message
            }
          }
        );
      } catch (updateError) {
        error.message +=
          ` | Failed to update document status: ${updateError.message}`;
      }

      throw error;
    }
  }

  async function upsertDocuments(chunks) {
    return pinecone.upsertDocuments(chunks);
  }

  async function searchDocuments(options = {}) {
    return pinecone.queryDocuments(options);
  }

  async function retrieveDocuments(options = {}) {
    return documentRetrievalService.retrieveDocuments(options);
  }

  async function listDocuments({
    category,
    status,
    page = 1,
    limit = 20
  } = {}) {
    if (!Number.isInteger(page) || page < 1) {
      throw new Error("page must be a positive integer.");
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error("limit must be between 1 and 100.");
    }

    const allowedStatuses = [
      "processing",
      "indexed",
      "failed"
    ];

    if (status && !allowedStatuses.includes(status)) {
      throw new Error(
        `Invalid status. Allowed values: ${allowedStatuses.join(", ")}`
      );
    }

    const filter = {};

    if (category) {
      filter.category = category;
    }

    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [documents, total] = await Promise.all([
      Document.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("-__v")
        .lean(),

      Document.countDocuments(filter)
    ]);

    return {
      success: true,
      documents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  async function deleteDocument({ documentId } = {}) {
    if (
      typeof documentId !== "string" ||
      !documentId.trim()
    ) {
      throw new Error("A valid documentId is required.");
    }

    const cleanDocumentId = documentId.trim();

    const existingDocument = await Document.findOne({
      documentId: cleanDocumentId
    });

    if (!existingDocument) {
      throw new Error(
        `Document not found: ${cleanDocumentId}`
      );
    }

    const pineconeResult =
      await pinecone.deleteDocumentsByDocumentId(cleanDocumentId);

    if (pineconeResult?.success !== true) {
      throw new Error(
        `Pinecone deletion was not confirmed for document: ${cleanDocumentId}`
      );
    }

    const mongoResult = await Document.deleteOne({
      documentId: cleanDocumentId
    });

    if (mongoResult.deletedCount !== 1) {
      throw new Error(
        `Pinecone chunks were deleted, but MongoDB metadata deletion failed for: ${cleanDocumentId}`
      );
    }

    return {
      success: true,
      documentId: cleanDocumentId,
      deletedFromPinecone: true,
      deletedFromMongoDB: true
    };
  }

  function detectIntent(message) {
    return intentDetectionService.detectIntent(message);
  }

  function detectLanguage(message, currentLanguage) {
    return languageService.detectLanguage(message, currentLanguage);
  }

  function getSupportedLanguages() {
    return languageService.getSupportedLanguages();
  }

  function createCustomerContext(initialContext = {}) {
    return customerContextService.createInitialContext(initialContext);
  }

  function updateCustomerContext(currentContext, intentResult) {
    return customerContextService.updateContext(
      currentContext,
      intentResult
    );
  }

  async function createSession(options) {
    return sessionService.createSession(options);
  }

  async function getSession(options) {
    return sessionService.getSession(options);
  }

  async function deleteSession(options) {
    return sessionService.deleteSession(options);
  }

  async function startLeadCapture(options) {
    return leadCaptureService.startLeadCapture(options);
  }

  async function submitLeadAnswer(options) {
    return leadCaptureService.submitLeadAnswer(options);
  }

  async function getLead(options) {
    return leadCaptureService.getLead(options);
  }

  async function getLeads(options = {}) {
    return leadCaptureService.getLeads(options);
  }

  async function generateText(prompt, options = {}) {
    return gemini.generateText(prompt, options);
  }

  async function connectDatabase() {
    return mongo.connect();
  }

  async function disconnectDatabase() {
    return mongo.disconnect();
  }

  function getStatus() {
    const connected = mongo.connection.readyState === 1;

    return {
      initialized: connected,
      database: connected ? "connected" : "disconnected",
      provider: "Gemini",
      vectorDatabase: "Pinecone"
    };
  }

  return {
    initializeDatabase,
    connectDatabase,
    disconnectDatabase,
    disconnect: disconnectDatabase,

    getStatus,
    generateText,

    processDocument,
    reindexDocument,
    upsertDocuments,
    searchDocuments,
    retrieveDocuments,
    listDocuments,
    deleteDocument,

    detectIntent,
    detectLanguage,
    getSupportedLanguages,

    createCustomerContext,
    updateCustomerContext,

    createSession,
    getSession,
    deleteSession,

    startLeadCapture,
    submitLeadAnswer,
    getLead,
    getLeads,

    ask,
    askStream
  };
}
