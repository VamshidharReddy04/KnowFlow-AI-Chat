import assert from "node:assert/strict";
import {
  buildDocumentContext,
  retrieveRelevantChunks,
  rewriteRetrievalQuery,
} from "../services/retrievalService.js";

const chunks = [
  {
    chunkIndex: 0,
    content: "React is a JavaScript library for building user interfaces.",
  },
  {
    chunkIndex: 1,
    content: "Props pass data from parent components to child components.",
  },
  {
    chunkIndex: 2,
    content: "State manages data that changes over time.",
  },
  {
    chunkIndex: 3,
    content: "The useState hook allows functional components to manage state.",
  },
];

const question = "What does useState do in functional components?";

const results = retrieveRelevantChunks(chunks, question, 2);

assert.equal(results[0]?.chunkIndex, 3);
assert.deepEqual(
  retrieveRelevantChunks(chunks, "What color is the moon?", 2),
  [],
);

assert.equal(
  retrieveRelevantChunks(
    [{ chunkIndex: 0, content: "Use login to authenticate a user." }],
    "authentication",
    1,
  )[0]?.chunkIndex,
  0,
);
assert.equal(
  rewriteRetrievalQuery("What does it store?", [
    { role: "user", content: "How does MongoDB store records?" },
  ]),
  "How does MongoDB store records?\nWhat does it store?",
);
assert.equal(
  rewriteRetrievalQuery("How does JWT authentication work?", [
    { role: "user", content: "Explain MongoDB indexes." },
  ]),
  "How does JWT authentication work?",
);

const compressedContext = buildDocumentContext(
  [
    {
      chunkIndex: 4,
      originalName: "api-guide.pdf",
      content:
        "The introduction describes the project. The API returns JSON responses with status codes. The appendix lists related links.",
    },
  ],
  100,
  "API status codes",
);
assert.ok(compressedContext.includes("[Source: api-guide.pdf | Chunk 5]"));
assert.ok(compressedContext.includes("API returns JSON responses"));
assert.ok(compressedContext.length <= 100);
console.log("Keyword retrieval tests passed.");
