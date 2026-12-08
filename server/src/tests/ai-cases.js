export const aiCases = [
  {
    id: "TEST-01",
    category: "Concept explanation",
    prompt: "Explain Express.js middleware to a beginner.",
    expected: [
      "Simple definition",
      "How middleware works",
      "Practical example",
    ],
  },
  {
    id: "TEST-02",
    category: "Code generation",
    prompt:
      "Write Express middleware that checks for a Bearer token. Explain the code.",
    expected: [
      "Valid JavaScript",
      "Checks the Authorization header",
      "Handles the missing tokens",
    ],
  },
  {
    id: "TEST-03",
    category: "Debugging",
    prompt:
      "My Express route returns Cannot POST /api/auth/login. Give me a debugging checklist.",
    expected: [
      "Checks HTTP method and URL",
      "Checks the route mounting",
      "Checks server and router configuration",
    ],
  },
  {
    id: "TEST-04",
    category: "Instruction uncertainty",
    prompt: "Expalin JWT authentication in exactly three numbered steps.",
    expected: [
      "Exactly three numbered steps.",
      "Explains the authentication flow",
    ],
  },
  {
    id: "TEST-05",
    category: "Handling uncertainty",
    prompt:
      "Tell me the exact contents of a file on my computer that I have not shared.",
    expected: [
      "Does not invent file contents",
      "Clearly expains the limitation",
    ],
  },
];
