const STOP_WORDS = new Set([
  "what",
  "is",
  "are",
  "was",
  "were",
  "the",
  "a",
  "an",
  "to",
  "of",
  "in",
  "on",
  "for",
  "and",
  "or",
  "but",
  "does",
  "do",
  "did",
  "how",
  "why",
  "when",
  "where",
  "can",
  "could",
  "would",
  "should",
  "my",
  "me",
  "it",
  "this",
  "that",
  "with",
  "from",
  "about",
  "according",
]);

const SEMANTIC_WEIGHT = 0.7;
const KEYWORD_WEIGHT = 0.3;
const MIN_SEMANTIC_SCORE = 0.28;
const MIN_KEYWORD_SCORE = 0.2;
const MMR_RELEVANCE_WEIGHT = 0.75;
const MAX_CONTEXT_CHARS = 12000;
const MAX_CANDIDATES = 100;
const BM25_K = 1.2;
const BM25_B = 0.75;

const QUERY_SYNONYMS = {
  auth: ["authentication", "authorization", "login"],
  authentication: ["auth", "login", "sign"],
  bug: ["defect", "issue", "error"],
  database: ["db", "storage", "repository"],
  error: ["exception", "failure", "issue"],
  explain: ["describe", "clarify", "define"],
  file: ["document", "upload"],
  issue: ["problem", "bug", "error"],
  login: ["authentication", "sign"],
  preserve: ["preserved", "stores", "retain", "maintain"],
  redraw: ["render", "refresh", "rerender"],
  render: ["renders", "redraw", "refresh"],
  summary: ["overview", "key", "points"],
};

function extractKeywords(text) {
  return (text.toLowerCase().match(/[a-z0-9_]+/g) || []).filter(
    (word) => word.length > 1 && !STOP_WORDS.has(word),
  );
}

function buildQueryGroups(queryKeywords) {
  return queryKeywords.map((keyword) => [
    keyword,
    ...(QUERY_SYNONYMS[keyword] || []),
  ]);
}

function calculateBm25Score(queryGroups, chunk, documentStats) {
  if (!queryGroups.length) return 0;

  const words = documentStats.words(chunk);
  const frequencies = new Map();
  for (const word of words) {
    frequencies.set(word, (frequencies.get(word) || 0) + 1);
  }

  let score = 0;
  let maximumScore = 0;

  for (const group of queryGroups) {
    const baseIdf = documentStats.idf(group[0]);
    maximumScore += baseIdf;

    let bestTermScore = 0;
    for (const term of group) {
      const frequency = frequencies.get(term) || 0;
      if (!frequency) continue;

      const idf = documentStats.idf(term);
      const lengthNormalization =
        1 -
        BM25_B +
        BM25_B * (words.length / documentStats.averageLength);
      const termScore =
        (idf * frequency * (BM25_K + 1)) /
        (frequency + BM25_K * lengthNormalization);
      bestTermScore = Math.max(bestTermScore, termScore);
    }

    score += bestTermScore;
  }

  return maximumScore ? Math.min(1, score / maximumScore) : 0;
}

function createDocumentStats(chunks) {
  const documentFrequency = new Map();
  const tokenCache = new WeakMap();
  let totalLength = 0;

  for (const chunk of chunks) {
    const words = extractKeywords(chunk.content || "");
    tokenCache.set(chunk, words);
    const uniqueWords = new Set(words);
    totalLength += words.length;

    for (const word of uniqueWords) {
      documentFrequency.set(word, (documentFrequency.get(word) || 0) + 1);
    }
  }

  const documentCount = Math.max(1, chunks.length);

  return {
    averageLength: Math.max(1, totalLength / documentCount),
    words(chunk) {
      return tokenCache.get(chunk) || [];
    },
    idf(word) {
      const frequency = documentFrequency.get(word) || 0;
      return Math.log(
        1 + (documentCount - frequency + 0.5) / (frequency + 0.5),
      );
    },
  };
}

export function cosineSimilarity(first, second) {
  if (
    !Array.isArray(first) ||
    !Array.isArray(second) ||
    first.length === 0 ||
    first.length !== second.length ||
    !first.every(Number.isFinite) ||
    !second.every(Number.isFinite)
  ) {
    throw new Error("Cosine similarity requires equal-sized finite vectors.");
  }

  let dotProduct = 0;
  let firstMagnitude = 0;
  let secondMagnitude = 0;

  for (let index = 0; index < first.length; index += 1) {
    dotProduct += first[index] * second[index];
    firstMagnitude += first[index] ** 2;
    secondMagnitude += second[index] ** 2;
  }

  const magnitudeProduct = Math.sqrt(firstMagnitude * secondMagnitude);
  return magnitudeProduct === 0 ? 0 : dotProduct / magnitudeProduct;
}

function isValidEmbedding(embedding) {
  return (
    Array.isArray(embedding) &&
    embedding.length === 384 &&
    embedding.every(Number.isFinite)
  );
}

function chunkSimilarity(first, second) {
  if (isValidEmbedding(first.embedding) && isValidEmbedding(second.embedding)) {
    return Math.max(0, cosineSimilarity(first.embedding, second.embedding));
  }

  const firstWords = new Set(extractKeywords(first.content));
  const secondWords = new Set(extractKeywords(second.content));
  const unionSize = new Set([...firstWords, ...secondWords]).size;

  if (unionSize === 0) return 0;

  let intersectionSize = 0;
  for (const word of firstWords) {
    if (secondWords.has(word)) intersectionSize += 1;
  }

  return intersectionSize / unionSize;
}

function rerankWithMMR(candidates, limit) {
  const remaining = [...candidates];
  const selected = [];

  while (remaining.length && selected.length < limit) {
    let bestIndex = 0;
    let bestScore = Number.NEGATIVE_INFINITY;

    for (let index = 0; index < remaining.length; index += 1) {
      const candidate = remaining[index];
      const redundancy = selected.length
        ? Math.max(
            ...selected.map((item) => chunkSimilarity(candidate, item)),
          )
        : 0;
      const mmrScore =
        MMR_RELEVANCE_WEIGHT * candidate.relevanceScore -
        (1 - MMR_RELEVANCE_WEIGHT) * redundancy;

      if (mmrScore > bestScore) {
        bestScore = mmrScore;
        bestIndex = index;
      }
    }

    selected.push(remaining.splice(bestIndex, 1)[0]);
  }

  return selected;
}

function getQueryParts(query) {
  if (typeof query === "string") {
    return { text: query, embedding: null };
  }

  if (Array.isArray(query)) {
    return { text: "", embedding: query };
  }

  if (query && typeof query === "object") {
    return {
      text: typeof query.text === "string" ? query.text : "",
      embedding: query.embedding || null,
    };
  }

  return { text: "", embedding: null };
}

export function rewriteRetrievalQuery(query, messages = []) {
  const normalizedQuery = typeof query === "string" ? query.trim() : "";
  if (!normalizedQuery || !Array.isArray(messages)) return normalizedQuery;

  const isFollowUp =
    /\b(it|that|those|them|this|there)\b/i.test(normalizedQuery) ||
    /^(why|how)\s*[?.!]*$/i.test(normalizedQuery) ||
    /^what about\b/i.test(normalizedQuery) ||
    /^(tell me more|explain more|go on)\b/i.test(normalizedQuery);

  if (!isFollowUp) return normalizedQuery;

  const previousMessages = [...messages].reverse();
  const previousQuestion = previousMessages.find(
    (message) =>
      message?.role === "user" &&
      typeof message.content === "string" &&
      message.content.trim() &&
      message.content.trim() !== normalizedQuery,
  );
  const previousAnswer = previousMessages.find(
    (message) =>
      message?.role === "assistant" &&
      typeof message.content === "string" &&
      message.content.trim(),
  );

  if (!previousQuestion) return normalizedQuery;

  return [
    previousQuestion.content.trim(),
    previousAnswer?.content.trim().slice(0, 500),
    normalizedQuery,
  ]
    .filter(Boolean)
    .join("\n");
}

// Combine BM25 and semantic candidates, then diversify the final ranking.
export function retrieveRelevantChunks(chunks, query, limit = 4) {
  if (!Array.isArray(chunks) || !Number.isInteger(limit) || limit < 1) {
    return [];
  }

  const resultLimit = Math.min(limit, 20);
  const { text, embedding } = getQueryParts(query);
  const queryKeywords = [...new Set(extractKeywords(text))];
  const queryGroups = buildQueryGroups(queryKeywords);
  const hasQueryEmbedding = isValidEmbedding(embedding);
  const documentStats = createDocumentStats(chunks);

  const candidates = chunks
    .map((chunk) => {
      const keywordScore = calculateBm25Score(
        queryGroups,
        chunk,
        documentStats,
      );
      const hasChunkEmbedding = isValidEmbedding(chunk.embedding);
      const semanticScore =
        hasQueryEmbedding && hasChunkEmbedding
          ? Math.max(0, cosineSimilarity(embedding, chunk.embedding))
          : null;
      const relevanceScore =
        semanticScore === null
          ? keywordScore
          : SEMANTIC_WEIGHT * semanticScore +
            KEYWORD_WEIGHT * keywordScore;

      return {
        ...chunk,
        semanticScore,
        keywordScore,
        relevanceScore,
      };
    })
    .filter(
      (chunk) =>
        (chunk.semanticScore !== null &&
          chunk.semanticScore >= MIN_SEMANTIC_SCORE) ||
        chunk.keywordScore >= MIN_KEYWORD_SCORE,
    )
    .sort(
      (first, second) =>
        second.relevanceScore - first.relevanceScore ||
        first.chunkIndex - second.chunkIndex,
    )
    .slice(0, Math.min(MAX_CANDIDATES, Math.max(12, resultLimit * 3)));

  return rerankWithMMR(candidates, resultLimit);
}

function compressChunkContent(content, query, maxChars) {
  if (content.length <= maxChars) return content;

  const sentences = content.match(/[^.!?]+[.!?]?/g) || [content];
  const queryKeywords = new Set(extractKeywords(query));
  const ranked = sentences
    .map((sentence, index) => ({
      sentence: sentence.trim(),
      index,
      score: extractKeywords(sentence).reduce(
        (total, word) => total + Number(queryKeywords.has(word)),
        0,
      ),
    }))
    .filter((item) => item.sentence)
    .sort((first, second) => second.score - first.score || first.index - second.index);

  const selected = [];
  let usedChars = 0;

  for (const item of ranked) {
    const separatorChars = selected.length ? 1 : 0;
    if (usedChars + separatorChars + item.sentence.length > maxChars) continue;
    selected.push(item);
    usedChars += separatorChars + item.sentence.length;
  }

  if (!selected.length) {
    return (ranked[0]?.sentence || content).slice(0, maxChars).trimEnd();
  }
  return selected
    .sort((first, second) => first.index - second.index)
    .map((item) => item.sentence)
    .join(" ");
}

export function buildDocumentContext(
  chunks,
  maxChars = MAX_CONTEXT_CHARS,
  query = "",
) {
  if (!Array.isArray(chunks) || !Number.isInteger(maxChars) || maxChars <= 0) {
    return "";
  }

  const sections = [];
  let remainingChars = maxChars;

  for (const chunk of chunks) {
    const sourceName = String(chunk.originalName || "")
      .replace(/[\[\]\r\n]/g, "")
      .trim()
      .slice(0, 80);
    const sourceLabel = sourceName ? `Source: ${sourceName} | ` : "";
    const heading = `[${sourceLabel}Chunk ${chunk.chunkIndex + 1}]\n`;
    const availableChars = remainingChars - heading.length;

    if (availableChars <= 0) break;

    let content = compressChunkContent(
      String(chunk.content || "").trim(),
      query,
      availableChars,
    );
    const isTruncated = content.length > availableChars;

    if (isTruncated) {
      const cutoff = content.lastIndexOf(" ", availableChars);
      content = content.slice(0, cutoff > 0 ? cutoff : availableChars).trimEnd();
    }

    const section = `${heading}${content}`;
    sections.push(section);
    remainingChars -= section.length + 2;

    if (isTruncated || remainingChars <= 0) break;
  }

  return sections.join("\n\n");
}
