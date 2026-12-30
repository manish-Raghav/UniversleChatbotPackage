
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { randomUUID } from "node:crypto";

const DEFAULT_MAX_FILE_SIZE = 5 * 1024 * 1024;

const DEFAULT_ALLOWED_EXTENSIONS = [
  ".pdf",
  ".txt",
  ".docx",
  ".doc"
];

export function createDocumentUploadMiddleware({
  uploadDir = path.join(process.cwd(), "uploads", "temp"),
  maxFileSize = DEFAULT_MAX_FILE_SIZE,
  allowedExtensions = DEFAULT_ALLOWED_EXTENSIONS,
  fieldName = "file"
} = {}) {
  if (!Number.isInteger(maxFileSize) || maxFileSize <= 0) {
    throw new Error("maxFileSize must be a positive integer.");
  }

  if (!Array.isArray(allowedExtensions) || allowedExtensions.length === 0) {
    throw new Error("At least one allowed file extension is required.");
  }

  const normalizedExtensions = allowedExtensions.map((extension) =>
    extension.toLowerCase().startsWith(".")
      ? extension.toLowerCase()
      : `.${extension.toLowerCase()}`
  );

  fs.mkdirSync(uploadDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (req, file, callback) => {
      callback(null, uploadDir);
    },

    filename: (req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();
      callback(null, `${randomUUID()}${extension}`);
    }
  });

  const upload = multer({
    storage,
    limits: {
      fileSize: maxFileSize,
      files: 1
    },
    fileFilter: (req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();

      if (!normalizedExtensions.includes(extension)) {
        return callback(
          new Error(
            `Unsupported file type. Allowed formats: ${normalizedExtensions.join(", ")}`
          )
        );
      }

      callback(null, true);
    }
  });

  return upload.single(fieldName);
}
