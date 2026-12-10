
const { Pinecone } = require("@pinecone-database/pinecone");

if (!process.env.PINECONE_API_KEY) {
  throw new Error("PINECONE_API_KEY is not configured");
}

const pinecone = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY,
});

const indexName = process.env.PINECONE_INDEX_NAME;

if (!indexName) {
  throw new Error("PINECONE_INDEX_NAME is not configured");
}

const pineconeIndex = pinecone.index({ name: indexName });

module.exports = {
  pinecone,
  pineconeIndex,
};
