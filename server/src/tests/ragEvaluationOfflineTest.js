import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildDocumentContext, retrieveRelevantChunks } from "../services/retrievalService.js";

const dataset = JSON.parse(
  await readFile(new URL("./rag-evaluation.v1.json", import.meta.url), "utf8"),
);
const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "before", "between", "by",
  "does", "for", "from", "how", "in", "is", "it", "of", "on", "or", "the",
  "to", "until", "up", "was", "what", "when", "where", "which", "with",
]);

function contentWords(text) {
  return new Set(
    (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
      (word) => !STOP_WORDS.has(word),
    ),
  );
}

function contextRelevanceProxy(query, context) {
  const queryWords = contentWords(query);
  if (!queryWords.size) return 0;
  const contextWords = contentWords(context);
  let matches = 0;
  for (const word of queryWords) {
    if (contextWords.has(word)) matches += 1;
  }
  return matches / queryWords.size;
}

function lexicalClaimCoverageProxy(answer, context) {
  const contextWords = contentWords(context);
  const claims = answer
    .split(/[.!?]+/)
    .map((claim) => contentWords(claim))
    .filter((claim) => claim.size);
  if (!claims.length) return { score: 0, unsupportedClaimRate: 1 };

  const coverage = claims.map((claim) => {
    let matches = 0;
    for (const word of claim) {
      if (contextWords.has(word)) matches += 1;
    }
    return matches / claim.size;
  });
  const fullySupportedClaims = coverage.filter((score) => score === 1).length;

  return {
    score: coverage.reduce((total, score) => total + score, 0) / coverage.length,
    unsupportedClaimRate: 1 - fullySupportedClaims / claims.length,
  };
}

assert.equal(dataset.version, "1.0.0");
assert.equal(dataset.evaluationType, "deterministic-offline-proxy");
assert.ok(dataset.retrievalCases.length > 0);
assert.ok(dataset.answerCases.length > 0);

let precisionTotal = 0;
let recallTotal = 0;
let contextRelevanceTotal = 0;

for (const testCase of dataset.retrievalCases) {
  const relevantIds = new Set(testCase.relevantChunkIds);
  const retrieved = retrieveRelevantChunks(
    testCase.chunks.map((chunk) => ({ ...chunk, evaluationId: chunk.id })),
    testCase.query,
    dataset.retrievalAtK,
  );
  const hits = retrieved.filter((chunk) => relevantIds.has(chunk.evaluationId)).length;
  const context = buildDocumentContext(retrieved);
  const precisionAtK = hits / dataset.retrievalAtK;
  const recallAtK = hits / relevantIds.size;
  const contextRelevance = contextRelevanceProxy(testCase.query, context);

  precisionTotal += precisionAtK;
  recallTotal += recallAtK;
  contextRelevanceTotal += contextRelevance;
  console.log(
    `${testCase.id}: precision@${dataset.retrievalAtK}=${precisionAtK.toFixed(2)}, recall@${dataset.retrievalAtK}=${recallAtK.toFixed(2)}, context-keyword-coverage=${contextRelevance.toFixed(2)}`,
  );
}

const retrievalCaseCount = dataset.retrievalCases.length;
const meanPrecisionAtK = precisionTotal / retrievalCaseCount;
const meanRecallAtK = recallTotal / retrievalCaseCount;
const meanContextRelevance = contextRelevanceTotal / retrievalCaseCount;

assert.ok(meanPrecisionAtK >= 0.75, "Mean precision@K proxy must be at least 0.75.");
assert.ok(meanRecallAtK >= 0.75, "Mean recall@K proxy must be at least 0.75.");
assert.ok(meanContextRelevance >= 0.65, "Mean context keyword coverage must be at least 0.65.");

let supportedAnswerScoreTotal = 0;
let hallucinatedAnswerScoreTotal = 0;
let hallucinationDetectionTotal = 0;

for (const testCase of dataset.answerCases) {
  const supported = lexicalClaimCoverageProxy(testCase.supportedAnswer, testCase.context);
  const hallucinated = lexicalClaimCoverageProxy(
    testCase.hallucinatedAnswer,
    testCase.context,
  );
  supportedAnswerScoreTotal += supported.score;
  hallucinatedAnswerScoreTotal += hallucinated.score;
  hallucinationDetectionTotal += hallucinated.unsupportedClaimRate;

  assert.equal(supported.unsupportedClaimRate, 0, `${testCase.id}: supported answer should have full lexical coverage.`);
  assert.ok(
    hallucinated.unsupportedClaimRate > 0,
    `${testCase.id}: injected unsupported content should be flagged by the lexical proxy.`,
  );
  console.log(
    `${testCase.id}: supported-claim-coverage=${supported.score.toFixed(2)}, hallucinated-claim-coverage=${hallucinated.score.toFixed(2)}, unsupported-claim-rate=${hallucinated.unsupportedClaimRate.toFixed(2)}`,
  );
}

const answerCaseCount = dataset.answerCases.length;
const meanSupportedAnswerScore = supportedAnswerScoreTotal / answerCaseCount;
const meanHallucinatedAnswerScore = hallucinatedAnswerScoreTotal / answerCaseCount;
const meanHallucinationDetectionRate = hallucinationDetectionTotal / answerCaseCount;

assert.equal(meanSupportedAnswerScore, 1, "Supported answers should have full lexical coverage.");
assert.ok(
  meanHallucinatedAnswerScore < meanSupportedAnswerScore,
  "Hallucinated answers should score lower than supported answers.",
);
assert.ok(
  meanHallucinationDetectionRate > 0,
  "The lexical proxy should flag injected unsupported claims.",
);

console.log(
  `Offline RAG evaluation (proxy scores): precision@${dataset.retrievalAtK}=${meanPrecisionAtK.toFixed(2)}, recall@${dataset.retrievalAtK}=${meanRecallAtK.toFixed(2)}, context-keyword-coverage=${meanContextRelevance.toFixed(2)}, supported-claim-coverage=${meanSupportedAnswerScore.toFixed(2)}, hallucinated-claim-coverage=${meanHallucinatedAnswerScore.toFixed(2)}, unsupported-claim-rate=${meanHallucinationDetectionRate.toFixed(2)}`,
);
console.log("These deterministic lexical metrics are not semantic/model-judged scores.");
