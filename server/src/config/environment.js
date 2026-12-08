export function validateEnvironment() {
  const required = ["MONGODB_URI", "JWT_SECRET", "GROQ_API_KEY"];
  const missing = required.filter(
    (key) => typeof process.env[key] !== "string" || !process.env[key].trim(),
  );

  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}
