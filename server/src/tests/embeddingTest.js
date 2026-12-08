import assert from "node:assert/strict";
import {
  generateEmbedding,
  generateEmbeddings,
} from "../services/embeddingService.js";
import {
  buildDocumentContext,
  cosineSimilarity,
  retrieveRelevantChunks,
} from "../services/retrievalService.js";

async function testEmbedding() {
  const text = "React is a JavaScript library for building user interfaces.";

  console.log("Generating embedding...");

  const embedding = await generateEmbedding(text);

  assert.equal(embedding.length, 384);
  assert.ok(embedding.every(Number.isFinite));
  const magnitude = Math.sqrt(
    embedding.reduce((sum, value) => sum + value ** 2, 0),
  );
  assert.ok(Math.abs(magnitude - 1) < 0.001);

  const batch = await generateEmbeddings([
    text,
    "The useState hook stores state in a React component.",
  ]);
  assert.equal(batch.length, 2);
  assert.ok(batch.every((vector) => vector.length === 384));
  assert.ok(batch.every((vector) => vector.every(Number.isFinite)));

  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);

  const firstVector = Array(384).fill(0);
  firstVector[0] = 1;
  const secondVector = Array(384).fill(0);
  secondVector[1] = 1;
  const chunks = [
    { chunkIndex: 0, content: "first", embedding: firstVector },
    { chunkIndex: 1, content: "second", embedding: secondVector },
  ];
  assert.deepEqual(
    retrieveRelevantChunks(chunks, secondVector, 1).map(
      (chunk) => chunk.chunkIndex,
    ),
    [1],
  );
  assert.throws(() => cosineSimilarity([1], [1, 0]));
  await assert.rejects(generateEmbedding(" "));
  assert.ok(buildDocumentContext([{ chunkIndex: 0, content: "evidence" }], 100).includes("[Chunk 1]"));
  assert.ok(
    buildDocumentContext(
      [{ chunkIndex: 0, content: "a ".repeat(100) }],
      50,
    ).length <= 50,
  );

  const documentChunks = [
    {
      chunkIndex: 0,
      content:
        "MongoDB stores structured records in collections and supports flexible database queries.",
    },
    {
      chunkIndex: 1,
      content:
        "React useState lets function components remember values across renders and update interface state.",
    },
    {
      chunkIndex: 2,
      content:
        "CSS defines visual styling, layout, colors, spacing, and responsive browser presentation.",
    },
    {
      chunkIndex: 3,
      content:
        "Express middleware validates HTTP requests before passing control to route handlers.",
    },
  ];
  const chunkEmbeddings = await generateEmbeddings(
    documentChunks.map((chunk) => chunk.content),
  );
  const embeddedChunks = documentChunks.map((chunk, index) => ({
    ...chunk,
    embedding: chunkEmbeddings[index],
  }));
  const queryEmbedding = await generateEmbedding(
    "How can I preserve information as the interface refreshes?",
  );
  const semanticResults = retrieveRelevantChunks(
    embeddedChunks,
    queryEmbedding,
    2,
  );

  assert.equal(semanticResults[0].chunkIndex, 1);
  console.log("End-to-end semantic retrieval tests passed.");
}

testEmbedding().catch((error) => {
  console.error("Embedding tests failed:", error);
  process.exitCode = 1;
});
