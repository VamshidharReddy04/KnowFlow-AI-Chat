import { splitTextIntoChunks } from "../services/chunkingService.js";

const sampleText = Array(100)
  .fill(
    `
    React is a JavaScript library.
    Components are reusable pieces of UI.
    Props pass data between components.
    State manages changing data.
    The useState hook manages component state.
  `,
  )
  .join("\n");

const chunks = splitTextIntoChunks(sampleText, 50, 10);

console.log("Total chunks:", chunks.length);

chunks.forEach((chunk) => {
  console.log(`\nChunk ${chunk.index + 1}`);
  console.log("Word count:", chunk.content.split(/\s+/).length);
  console.log(chunk.content);
});
