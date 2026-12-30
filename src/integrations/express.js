
import { unlink } from "node:fs/promises";

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function validateOptionalString(value, field) {
  if (value !== undefined && typeof value !== "string") {
    return `${field} must be a string.`;
  }

  return null;
}

function sendSafeError(res, error, operation) {
  console.error(`${operation} failed:`, error);

  return res.status(500).json({
    success: false,
    message: "An unexpected error occurred. Please try again."
  });
}

export function createChatbotRouter(chatbot, options = {}) {
  if (!chatbot) {
    throw new Error("Chatbot instance is required.");
  }

  const { express, uploadMiddleware } = options;

  if (!express) {
    throw new Error("Express must be provided.");
  }

  const router = express.Router();

  router.post("/message", async (req, res) => {
    try {
      const { message, sessionId, language, category } = req.body || {};

      if (!isNonEmptyString(message)) {
        return res.status(400).json({
          success: false,
          message: "A valid message is required."
        });
      }

      for (const [field, value] of Object.entries({
        sessionId,
        language,
        category
      })) {
        const error = validateOptionalString(value, field);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }
      }

      const result = await chatbot.ask({
        question: message.trim(),
        sessionId: sessionId?.trim(),
        language: language?.trim(),
        category: category?.trim()
      });

      return res.json(result);
    } catch (error) {
      return sendSafeError(res, error, "Chat request");
    }
  });

  router.post("/leads/start", async (req, res) => {
    try {
      if (!isObject(req.body) || Object.keys(req.body).length === 0) {
        return res.status(400).json({
          success: false,
          message: "A valid request body is required."
        });
      }

      const result = await chatbot.startLeadCapture(req.body);
      return res.json(result);
    } catch (error) {
      return sendSafeError(res, error, "Lead capture start");
    }
  });

  router.post("/leads/answer", async (req, res) => {
    try {
      if (!isObject(req.body) || Object.keys(req.body).length === 0) {
        return res.status(400).json({
          success: false,
          message: "A valid request body is required."
        });
      }

      const result = await chatbot.submitLeadAnswer(req.body);
      return res.json(result);
    } catch (error) {
      return sendSafeError(res, error, "Lead answer submission");
    }
  });

  router.get("/leads/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;

      if (!isNonEmptyString(sessionId)) {
        return res.status(400).json({
          success: false,
          message: "A valid sessionId is required."
        });
      }

      const result = await chatbot.getLead({
        sessionId: sessionId.trim()
      });

      return res.json(result);
    } catch (error) {
      return sendSafeError(res, error, "Lead retrieval");
    }
  });

  router.get("/sessions/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;

      if (!isNonEmptyString(sessionId)) {
        return res.status(400).json({
          success: false,
          message: "A valid sessionId is required."
        });
      }

      const result = await chatbot.getSession({
        sessionId: sessionId.trim()
      });

      if (!result) {
        return res.status(404).json({
          success: false,
          message: "Session not found."
        });
      }

      return res.json(result);
    } catch (error) {
      return sendSafeError(res, error, "Session retrieval");
    }
  });

  router.delete("/sessions/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;

      if (!isNonEmptyString(sessionId)) {
        return res.status(400).json({
          success: false,
          message: "A valid sessionId is required."
        });
      }

      const result = await chatbot.deleteSession({
        sessionId: sessionId.trim()
      });

      return res.json({
        success: true,
        result
      });
    } catch (error) {
      return sendSafeError(res, error, "Session deletion");
    }
  });

  router.post(
    "/documents",
    (req, res, next) => {
      if (!uploadMiddleware) {
        return res.status(500).json({
          success: false,
          message: "Document upload middleware is not configured."
        });
      }

      uploadMiddleware(req, res, (error) => {
        if (error) {
          console.error("Document upload failed:", error);

          return res.status(400).json({
            success: false,
            message: "Document upload failed. Check the file type and size."
          });
        }

        next();
      });
    },
    async (req, res) => {
      const filePath = req.file?.path;

      try {
        if (!filePath) {
          return res.status(400).json({
            success: false,
            message: "Please upload a document using the file field."
          });
        }

        const { documentId, category } = req.body || {};

        if (!isNonEmptyString(documentId)) {
          return res.status(400).json({
            success: false,
            message: "A valid documentId is required."
          });
        }

        if (!isNonEmptyString(category)) {
          return res.status(400).json({
            success: false,
            message: "A valid category is required."
          });
        }

        const result = await chatbot.processDocument({
          filePath,
          documentId: documentId.trim(),
          category: category.trim()
        });

        return res.status(201).json({
          success: true,
          message: "Document processed successfully.",
          result
        });
      } catch (error) {
        return sendSafeError(res, error, "Document processing");
      } finally {
        if (filePath) {
          try {
            await unlink(filePath);
          } catch (error) {
            if (error.code !== "ENOENT") {
              console.error("Uploaded file cleanup failed:", error);
            }
          }
        }
      }
    }
  );

  return router;
}
