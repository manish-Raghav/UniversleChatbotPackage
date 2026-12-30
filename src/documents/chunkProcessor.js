
import { splitTextIntoChunks } from "./textChunker.js";

export async function processDocumentChunks({
  text,
  documentId,
  category,
  title,
  chunkSize = 1000,
  overlap = 200,
  saveChunks
}) {
  if (!text || typeof text !== "string" || !text.trim()) {
    throw new Error("Valid document text is required.");
  }

  if (
    typeof saveChunks !== "undefined" &&
    typeof saveChunks !== "function"
  ) {
    throw new Error("saveChunks must be a function.");
  }

  const chunks = splitTextIntoChunks(
    text,
    chunkSize,
    overlap
  );

  if (!chunks.length) {
    throw new Error("No chunks generated.");
  }

  const processedChunks = chunks.map((chunk) => ({
    documentId: documentId || null,
    category: category || null,
    title: title || "Untitled",
    chunkIndex: chunk.chunkIndex,
    text: chunk.text,
    charCount: chunk.charCount
  }));

  if (saveChunks) {
    await saveChunks(processedChunks);
  }

  return {
    documentId: documentId || null,
    totalChunks: processedChunks.length,
    totalCharacters: text.length,
    chunks: processedChunks
  };
}
