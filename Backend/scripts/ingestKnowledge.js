
require("dotenv").config();

const {
  ingestYoungAdulthoodKnowledge
} = require("../src/services/knowledgeIngestionService");

async function main() {
  try {
    console.log("Starting Baikology knowledge ingestion...");

    const result = await ingestYoungAdulthoodKnowledge();

    console.log("\nIngestion summary:");
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("\nKnowledge ingestion failed:");
    console.error(error.message);
    process.exitCode = 1;
  }
}

main();
