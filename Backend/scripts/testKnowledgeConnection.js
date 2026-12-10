
require("dotenv").config();

const { generateEmbedding } = require("../src/services/embeddingService");
const { pineconeIndex } = require("../src/config/pinecone");

async function main() {
  try {
    console.log("Testing Mistral embeddings...");

    const embedding = await generateEmbedding(
      "Baikology women's health learning assistant"
    );

    console.log("Mistral connected successfully.");
    console.log("Embedding dimensions:", embedding.length);

    if (embedding.length !== 1024) {
      throw new Error(
        `Expected 1024 dimensions, received ${embedding.length}`
      );
    }

    console.log("\nTesting Pinecone connection...");

    const stats = await pineconeIndex.describeIndexStats();

    console.log("Pinecone connected successfully.");
    console.log("Index dimensions:", stats.dimension);
    console.log("Existing records:", stats.totalRecordCount);

    if (stats.dimension !== 1024) {
      throw new Error(
        `Pinecone index must have 1024 dimensions, received ${stats.dimension}`
      );
    }

    console.log("\nAll connection tests passed!");
  } catch (error) {
    console.error("\nConnection test failed:");
    console.error(error.message);
    process.exitCode = 1;
  }
}

main();
