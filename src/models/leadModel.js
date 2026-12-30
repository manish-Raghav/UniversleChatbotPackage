
export function createLeadModel(connection) {
  if (!connection) {
    throw new Error("MongoDB connection is required.");
  }

  const leadSchema = new connection.base.Schema(
    {
      sessionId: {
        type: String,
        required: true,
        unique: true
      },
      answers: {
        type: connection.base.Schema.Types.Mixed,
        default: {}
      },
      fieldDefinitions: {
        type: connection.base.Schema.Types.Mixed,
        default: []
      },
      currentField: {
        type: String,
        default: null
      },
      status: {
        type: String,
        enum: ["collecting", "completed"],
        default: "collecting"
      },
      completedAt: {
        type: Date,
        default: null
      }
    },
    { timestamps: true }
  );

  return (
    connection.models.ChatbotLead ||
    connection.model("ChatbotLead", leadSchema)
  );
}
