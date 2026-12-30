
import { extractDocumentText } from "./textExtractor.js";
import { processDocumentChunks } from "./chunkProcessor.js";

export async function processDocument({
  filePath,
  documentId,
  category,
  title,
  chunkSize = 1000,
  overlap = 200,
  saveChunks
}) {
  if (!filePath || typeof filePath !== "string") {
    throw new Error("A valid filePath is required.");
  }

  const extractedText = await extractDocumentText(filePath);

  if (!extractedText || !extractedText.trim()) {
    throw new Error("No text could be extracted from the document.");
  }

  const result = await processDocumentChunks({
    text: extractedText,
    documentId,
    category,
    title,
    chunkSize,
    overlap,
    saveChunks
  });

  return {
    ...result,
    extractedText
  };
}
