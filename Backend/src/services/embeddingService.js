
const { mistralClientPromise } = require("../config/mistral");

const EMBEDDING_MODEL = "mistral-embed";

async function generateEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) {
    throw new Error("At least one text is required for embedding");
  }

  if (texts.some((text) => typeof text !== "string" || !text.trim())) {
    throw new Error("All embedding inputs must be non-empty strings");
  }

  const mistral = await mistralClientPromise;

  const response = await mistral.embeddings.create({
    model: EMBEDDING_MODEL,
    inputs: texts,
  });

  return response.data.map((item) => item.embedding);
}

async function generateEmbedding(text) {
  const [embedding] = await generateEmbeddings([text]);
  return embedding;
}

module.exports = {
  generateEmbeddings,
  generateEmbedding,
  EMBEDDING_MODEL,
};
