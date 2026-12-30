
export function createDocumentModel(connection) {
  if (!connection) {
    throw new Error("MongoDB connection is required.");
  }

  const mongoose = connection.base;

  const documentSchema = new mongoose.Schema(
    {
      documentId: {
        type: String,
        required: true,
        unique: true,
        trim: true
      },

      title: {
        type: String,
        required: true,
        trim: true
      },

      originalFileName: {
        type: String,
        required: true,
        trim: true
      },

      fileType: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
      },

      category: {
        type: String,
        required: true,
        trim: true,
        default: "general"
      },

      status: {
        type: String,
        enum: ["processing", "indexed", "failed"],
        default: "processing"
      },

      chunkCount: {
        type: Number,
        default: 0,
        min: 0
      },

      totalCharacters: {
        type: Number,
        default: 0,
        min: 0
      },

      errorMessage: {
        type: String,
        default: null
      }
    },
    {
      timestamps: true
    }
  );

  return (
    connection.models.ChatbotDocument ||
    connection.model("ChatbotDocument", documentSchema)
  );
}
