
import { Pinecone } from "@pinecone-database/pinecone";

export function createPineconeProvider({
  apiKey,
  indexName,
  namespace
}) {
  if (!apiKey) {
    throw new Error("Pinecone API key is required.");
  }

  if (!indexName) {
    throw new Error("Pinecone index name is required.");
  }

  const pinecone = new Pinecone({ apiKey });

  const index = namespace
    ? pinecone.index({ name: indexName, namespace })
    : pinecone.index({ name: indexName });

  async function upsertDocuments(chunks) {
    if (!Array.isArray(chunks) || chunks.length === 0) {
      throw new Error("At least one document chunk is required.");
    }

    const documents = chunks.map((chunk) => {
      if (!chunk || typeof chunk.text !== "string" || !chunk.text.trim()) {
        throw new Error("Every chunk must contain valid text.");
      }

      if (!chunk.documentId || chunk.chunkIndex === undefined) {
        throw new Error(
          "Every chunk must have documentId and chunkIndex."
        );
      }

      return {
        _id: `${chunk.documentId}-${chunk.chunkIndex}`,
        chunk_text: chunk.text,
        documentId: String(chunk.documentId),
        chunkIndex: chunk.chunkIndex,
        category: chunk.category || "general",
        title: chunk.title || chunk.documentTitle || "Untitled",
        charCount: chunk.charCount ?? chunk.text.length
      };
    });

    const batchSize = 96;

    for (let i = 0; i < documents.length; i += batchSize) {
      await index.documents.upsert({
        documents: documents.slice(i, i + batchSize)
      });
    }

    return {
      success: true,
      totalDocuments: documents.length
    };
  }

  async function queryDocuments({
    query,
    topK = 5,
    filter,
    includeFields = [
      "chunk_text",
      "documentId",
      "chunkIndex",
      "category",
      "title"
    ]
  }) {
    if (!query || typeof query !== "string" || !query.trim()) {
      throw new Error("A valid search query is required.");
    }

    if (!Number.isInteger(topK) || topK < 1) {
      throw new Error("topK must be a positive integer.");
    }

    return index.documents.search({
      scoreBy: [
        {
          type: "embed",
          field: "chunk_text",
          query: query.trim()
        }
      ],
      topK,
      ...(filter ? { filter } : {}),
      includeFields
    });
  }

  async function deleteDocumentsByDocumentId(documentId) {
    if (
      !documentId ||
      typeof documentId !== "string" ||
      !documentId.trim()
    ) {
      throw new Error("A valid documentId is required.");
    }

    const normalizedDocumentId = documentId.trim();

    const result = await index.documents.delete({
      filter: {
        documentId: {
          $eq: normalizedDocumentId
        }
      }
    });

    return {
      success: true,
      documentId: normalizedDocumentId,
      matchedRecords: result.matchedRecords ?? null
    };
  }

  return {
    upsertDocuments,
    queryDocuments,
    deleteDocumentsByDocumentId
  };
}
