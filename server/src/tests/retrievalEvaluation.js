import assert from "node:assert/strict";

import {
  generateEmbedding,
  generateEmbeddings,
} from "../services/embeddingService.js";
import { retrieveRelevantChunks } from "../services/retrievalService.js";

const chunks = [
  {
    chunkIndex: 0,
    documentId: "database",
    content:
      "MongoDB stores flexible JSON-like BSON records in collections and supports document queries.",
  },
  {
    chunkIndex: 1,
    documentId: "frontend",
    content:
      "React useState lets function components retain and update local values when the view renders again.",
  },
  {
    chunkIndex: 2,
    documentId: "frontend",
    content:
      "CSS controls a web page's visual appearance, including spacing, color, and responsive layout.",
  },
  {
    chunkIndex: 3,
    documentId: "backend",
    content:
      "Express middleware inspects incoming HTTP requests and passes control to the next route handler.",
  },
];

const cases = [
  {
    query: "How can a component preserve its data after its screen redraws?",
    documentId: "frontend",
    relevantChunkIndex: 1,
  },
  {
    query: "Where does Mongo store object-shaped records?",
    documentId: "database",
    relevantChunkIndex: 0,
  },
  {
    query: "What defines the spacing and colors of a web page?",
    documentId: "frontend",
    relevantChunkIndex: 2,
  },
  {
    query: "What runs before a web route to check a request?",
    documentId: "backend",
    relevantChunkIndex: 3,
  },
];

async function evaluateRetrieval() {
  const embeddings = await generateEmbeddings(
    chunks.map((chunk) => chunk.content),
  );
  const embeddedChunks = chunks.map((chunk, index) => ({
    ...chunk,
    embedding: embeddings[index],
  }));
  let reciprocalRankTotal = 0;
  let recallTotal = 0;
  const resultLimit = 3;

  for (const testCase of cases) {
    const queryEmbedding = await generateEmbedding(testCase.query);
    const scopedChunks = embeddedChunks.filter(
      (chunk) => chunk.documentId === testCase.documentId,
    );
    const results = retrieveRelevantChunks(
      scopedChunks,
      { text: testCase.query, embedding: queryEmbedding },
      resultLimit,
    );
    const rank = results.findIndex(
      (chunk) => chunk.chunkIndex === testCase.relevantChunkIndex,
    );

    if (rank >= 0) {
      reciprocalRankTotal += 1 / (rank + 1);
      recallTotal += 1;
    }

    console.log(
      `${testCase.documentId}: expected chunk ${testCase.relevantChunkIndex}, rank ${
        rank < 0 ? "not retrieved" : rank + 1
      }`,
    );
  }

  const meanReciprocalRank = reciprocalRankTotal / cases.length;
  const recallAtK = recallTotal / cases.length;

  console.log(
    `Retrieval evaluation: MRR=${meanReciprocalRank.toFixed(2)}, Recall@${resultLimit}=${recallAtK.toFixed(2)}`,
  );

  assert.ok(meanReciprocalRank >= 0.75, "MRR must be at least 0.75.");
  assert.ok(recallAtK >= 0.75, `Recall@${resultLimit} must be at least 0.75.`);
}

evaluateRetrieval().catch((error) => {
  console.error("Retrieval evaluation failed:", error);
  process.exitCode = 1;
});
