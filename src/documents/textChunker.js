
export const splitTextIntoChunks = (
  text,
  chunkSize = 1000,
  overlap = 200
) => {
  if (!text || typeof text !== "string") {
    throw new Error("Valid text is required.");
  }

  if (
    chunkSize <= 0 ||
    overlap < 0 ||
    overlap >= chunkSize
  ) {
    throw new Error("Invalid chunk size or overlap.");
  }

  const cleanText = text.trim();

  if (!cleanText) {
    throw new Error("Text cannot be empty.");
  }

  const chunks = [];
  let start = 0;
  let chunkIndex = 0;

  while (start < cleanText.length) {
    let end = Math.min(start + chunkSize, cleanText.length);

    
    if (end < cleanText.length) {
      const spaceIndex = cleanText.lastIndexOf(" ", end);
      const newlineIndex = cleanText.lastIndexOf("\n", end);
      const boundary = Math.max(spaceIndex, newlineIndex);

      if (boundary > start) {
        end = boundary;
      }
    }

    const chunkText = cleanText.slice(start, end).trim();

    if (chunkText) {
      chunks.push({
        chunkIndex,
        text: chunkText,
        charCount: chunkText.length,
      });

      chunkIndex++;
    }

    if (end >= cleanText.length) break;

   
    let nextStart = end - overlap;

    
    const nextSpace = cleanText.indexOf(" ", nextStart);
    const nextNewline = cleanText.indexOf("\n", nextStart);

    let nextBoundary;

    if (nextSpace === -1) {
      nextBoundary = nextNewline;
    } else if (nextNewline === -1) {
      nextBoundary = nextSpace;
    } else {
      nextBoundary = Math.min(nextSpace, nextNewline);
    }

    start = nextBoundary === -1 ? end : nextBoundary + 1;

    while (
      start < cleanText.length &&
      /\s/.test(cleanText[start])
    ) {
      start++;
    }
  }

  return chunks;
};
s