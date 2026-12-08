const DEFAULT_CHUNK_SIZE = 500;
const DEFAULT_CHUNK_OVERLAP = 75;

export function splitTextIntoChunks(
  text,
  chunkSize = DEFAULT_CHUNK_SIZE,
  overlap = DEFAULT_CHUNK_OVERLAP,
) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Text cannot be empty.");
  }

  if (
    !Number.isInteger(chunkSize) ||
    !Number.isInteger(overlap) ||
    chunkSize <= 0 ||
    overlap < 0 ||
    overlap >= chunkSize
  ) {
    throw new Error("Invalid chunk size or overlap.");
  }

  const words = text.trim().split(/\s+/);
  const chunks = [];
  const step = chunkSize - overlap;

  for (let start = 0; start < words.length; start += step) {
    const chunkWords = words.slice(start, start + chunkSize);

    if (chunkWords.length === 0) break;

    chunks.push({
      content: chunkWords.join(" "),
      index: chunks.length,
    });
  }

  return chunks;
}
