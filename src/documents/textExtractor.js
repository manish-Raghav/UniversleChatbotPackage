
import path from "path";
import fs from "fs/promises";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import WordExtractor from "word-extractor";

/**
 * Extract text from an uploaded document.
 *
 * @param {string} filePath - Absolute path of uploaded document
 * @returns {Promise<string>} Extracted document text
 */
export const extractDocumentText = async (filePath) => {
  if (!filePath) {
    throw new Error("Document file path is required.");
  }

  const extension = path.extname(filePath).toLowerCase();

  let extractedText = "";

  try {
    switch (extension) {
      // PDF EXTRACTION
      case ".pdf": {
        const buffer = await fs.readFile(filePath);

        const parser = new PDFParse({
          data: buffer,
        });

        try {
          const result = await parser.getText();
          extractedText = result.text || "";
        } finally {
          await parser.destroy();
        }

        break;
      }

      // TXT EXTRACTION
      case ".txt": {
        extractedText = await fs.readFile(filePath, "utf-8");
        break;
      }

      // DOCX EXTRACTION
      case ".docx": {
        const result = await mammoth.extractRawText({
          path: filePath,
        });

        extractedText = result.value || "";
        break;
      }

      // DOC EXTRACTION
      case ".doc": {
        const extractor = new WordExtractor();
        const document = await extractor.extract(filePath);

        extractedText = document.getBody() || "";
        break;
      }

      default:
        throw new Error(
          `Unsupported document format: ${extension}`
        );
    }

    // Normalize extracted text
    extractedText = extractedText
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    // Do not accept empty documents
    if (!extractedText) {
      throw new Error(
        "No readable text found. The document may be empty or scanned."
      );
    }

    return extractedText;

  } catch (error) {
    console.error("Document extraction error:", error.message);
    throw new Error(
      `Text extraction failed: ${error.message}`
    );
  }
};
