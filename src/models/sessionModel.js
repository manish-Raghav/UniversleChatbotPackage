
export function createSessionModel(connection) {
  if (!connection) {
    throw new Error("MongoDB connection is required.");
  }

  const messageSchema = new connection.base.Schema(
    {
      role: {
        type: String,
        enum: ["user", "assistant"],
        required: true
      },
      content: {
        type: String,
        required: true
      },
      createdAt: {
        type: Date,
        default: Date.now
      }
    },
    { _id: false }
  );

  const sessionSchema = new connection.base.Schema(
    {
      sessionId: {
        type: String,
        required: true,
        unique: true
      },
      language: {
        type: String,
        default: "en"
      },
      customerContext: {
        type: connection.base.Schema.Types.Mixed,
        default: {}
      },
      messages: {
        type: [messageSchema],
        default: []
      },
      status: {
        type: String,
        enum: ["active", "completed"],
        default: "active"
      }
    },
    { timestamps: true }
  );

  return (
    connection.models.ChatbotSession ||
    connection.model("ChatbotSession", sessionSchema)
  );
}
