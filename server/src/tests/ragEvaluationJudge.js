import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { evaluateAnswerFaithfulness } from "../services/aiService.js";

if (!process.env.GROQ_API_KEY) {
  throw new Error("Set GROQ_API_KEY to run the live RAG judge evaluation.");
}

const dataset = JSON.parse(
  await readFile(new URL("./rag-evaluation.v1.json", import.meta.url), "utf8"),
);

for (const testCase of dataset.answerCases) {
  const supported = await evaluateAnswerFaithfulness({
    question: testCase.question,
    context: testCase.context,
    answer: testCase.supportedAnswer,
  });
  const hallucinated = await evaluateAnswerFaithfulness({
    question: testCase.question,
    context: testCase.context,
    answer: testCase.hallucinatedAnswer,
  });

  assert.ok(
    supported.faithfulnessScore >= 0.75,
    `${testCase.id}: supported answer should receive a high score.`,
  );
  assert.ok(
    hallucinated.unsupportedClaims.length > 0,
    `${testCase.id}: unsupported content should be identified.`,
  );
  assert.ok(
    hallucinated.faithfulnessScore < supported.faithfulnessScore,
    `${testCase.id}: hallucinated answer should score below supported answer.`,
  );

  console.log(
    `${testCase.id}: supported=${supported.faithfulnessScore.toFixed(2)}, hallucinated=${hallucinated.faithfulnessScore.toFixed(2)}, unsupportedClaims=${hallucinated.unsupportedClaims.length}`,
  );
}

console.log("Live RAG judge evaluation passed.");
