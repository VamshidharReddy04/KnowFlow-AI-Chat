import { pipeline } from "@huggingface/transformers";

// Embedding model: converts text into 384-dimensional vectors.
const MODEL = "onnx-community/all-MiniLM-L6-v2-ONNX";
const EMBEDDING_DIMENSIONS = 384;
const BATCH_SIZE = 8;

// Keep one model instance instead of loading it for every request.
let extractorPromise = null;

async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = pipeline("feature-extraction", MODEL).catch((error) => {
      extractorPromise = null;
      throw error;
    });
  }

  return extractorPromise;
}

// Convert text into a numerical embedding.
export async function generateEmbedding(text) {
  const [embedding] = await generateEmbeddings([text]);
  return embedding;
}

export async function generateEmbeddings(texts) {
  if (
    !Array.isArray(texts) ||
    texts.some((text) => typeof text !== "string" || !text.trim())
  ) {
    throw new Error("Texts must be an array of non-empty strings.");
  }

  if (texts.length === 0) return [];

  const extractor = await getExtractor();
  const embeddings = [];

  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const batch = texts.slice(start, start + BATCH_SIZE);
    const output = await extractor(batch, {
      pooling: "mean",
      normalize: true,
    });
    const batchEmbeddings = output.tolist();

    if (
      !Array.isArray(batchEmbeddings) ||
      batchEmbeddings.length !== batch.length
    ) {
      throw new Error("The embedding model returned an invalid batch.");
    }

    for (const embedding of batchEmbeddings) {
      if (
        !Array.isArray(embedding) ||
        embedding.length !== EMBEDDING_DIMENSIONS ||
        !embedding.every(Number.isFinite)
      ) {
        throw new Error("The embedding model returned an invalid vector.");
      }

      embeddings.push(embedding);
    }
  }

  return embeddings;
}
