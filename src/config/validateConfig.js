
const requiredFields = [
  "geminiApiKey",
  "pineconeApiKey",
  "pineconeIndex",
  "mongodbUri"
];

const DEFAULT_RAG_CONFIG = {
  topK: 5,
  maxTopK: 10,
  minRelevanceScore: 0.28,
  borderlineScore: 0.22,
  maxContextChunks: 3,
  maxHistoryMessages: 4,
  maxOutputTokens: 400,
  temperature: 0.3
};

function validatePositiveInteger(value, field, allowZero = false) {
  const valid = Number.isInteger(value) &&
    (allowZero ? value >= 0 : value > 0);

  if (!valid) {
    throw new Error(
      `${field} must be a ${allowZero ? "non-negative" : "positive"} integer.`
    );
  }
}

function validateScore(value, field) {
  if (typeof value !== "number" || value < 0 || value > 1) {
    throw new Error(`${field} must be a number between 0 and 1.`);
  }
}

export function validateConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("Chatbot configuration must be an object.");
  }

  const normalizedConfig = {};

  for (const field of requiredFields) {
    if (typeof config[field] !== "string" || !config[field].trim()) {
      throw new Error(`Missing required configuration: ${field}`);
    }

    normalizedConfig[field] = config[field].trim();
  }

  if (
    !normalizedConfig.mongodbUri.startsWith("mongodb://") &&
    !normalizedConfig.mongodbUri.startsWith("mongodb+srv://")
  ) {
    throw new Error("Invalid MongoDB connection URI.");
  }

  if (
    config.namespace !== undefined &&
    typeof config.namespace !== "string"
  ) {
    throw new Error("Pinecone namespace must be a string.");
  }

  if (
    config.geminiModel !== undefined &&
    (typeof config.geminiModel !== "string" || !config.geminiModel.trim())
  ) {
    throw new Error("Gemini model must be a non-empty string.");
  }

  if (
    config.rag !== undefined &&
    (!config.rag || typeof config.rag !== "object" || Array.isArray(config.rag))
  ) {
    throw new Error("RAG configuration must be an object.");
  }

  const rag = {
    ...DEFAULT_RAG_CONFIG,
    ...(config.rag || {})
  };

  validatePositiveInteger(rag.maxTopK, "rag.maxTopK");
  validatePositiveInteger(rag.topK, "rag.topK");
  validatePositiveInteger(rag.maxContextChunks, "rag.maxContextChunks");
  validatePositiveInteger(rag.maxHistoryMessages, "rag.maxHistoryMessages", true);
  validatePositiveInteger(rag.maxOutputTokens, "rag.maxOutputTokens");

  if (rag.topK > rag.maxTopK) {
    throw new Error("rag.topK cannot exceed rag.maxTopK.");
  }

  validateScore(rag.minRelevanceScore, "rag.minRelevanceScore");
  validateScore(rag.borderlineScore, "rag.borderlineScore");

  if (rag.borderlineScore > rag.minRelevanceScore) {
    throw new Error(
      "rag.borderlineScore cannot exceed rag.minRelevanceScore."
    );
  }

  if (
    typeof rag.temperature !== "number" ||
    rag.temperature < 0 ||
    rag.temperature > 2
  ) {
    throw new Error("rag.temperature must be between 0 and 2.");
  }

  return {
    ...config,
    ...normalizedConfig,
    namespace: config.namespace?.trim() || undefined,
    geminiModel: config.geminiModel?.trim() || "gemini-3.1-flash-lite",
    rag
  };
}
