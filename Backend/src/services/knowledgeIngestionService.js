
const fs = require("fs");
const path = require("path");

const { generateEmbeddings } = require("./embeddingService");
const { createDocumentChunks } = require("./chunkingService");
const { pineconeIndex } = require("../config/pinecone");

const DATA_DIR = path.resolve(__dirname, "../../data/younghood");
const EXTRACTED_DIR = path.join(DATA_DIR, "extracted");
const METADATA_FILE = path.join(DATA_DIR, "metadata.json");

const ALLOWED_STATUSES = new Set(["primary", "supporting"]);
const EMBEDDING_BATCH_SIZE = 32;
const UPSERT_BATCH_SIZE = 50;
const NAMESPACE = "young_adulthood";

function loadMetadata() {
  const raw = fs.readFileSync(METADATA_FILE, "utf8");
  const metadata = JSON.parse(raw);

  if (!metadata.stage || !Array.isArray(metadata.sources)) {
    throw new Error("Invalid knowledge metadata structure");
  }

  return metadata;
}

function isRelevantPage(pageNumber, pagesRelevant) {
  if (!pagesRelevant) return true;

  const match = String(pagesRelevant).match(/^(\d+)\s*-\s*(\d+)$/);

  if (!match) {
    throw new Error(`Invalid pages_relevant value: ${pagesRelevant}`);
  }

  const start = Number(match[1]);
  const end = Number(match[2]);

  return pageNumber >= start && pageNumber <= end;
}

function loadSourceText(source) {
  const textFilename = source.filename.replace(/\.pdf$/i, ".txt");
  const filePath = path.join(EXTRACTED_DIR, textFilename);

  if (!fs.existsSync(filePath)) {
    throw new Error(`Extracted file missing: ${textFilename}`);
  }

  return fs.readFileSync(filePath, "utf8");
}

function prepareSourceChunks(source, stage) {
  const text = loadSourceText(source);
  const allChunks = createDocumentChunks(text);

  return allChunks
    .filter((chunk) =>
      isRelevantPage(chunk.pageNumber, source.pages_relevant)
    )
    .map((chunk) => ({
      id: `${source.id}-p${chunk.pageNumber}-c${chunk.chunkIndex}`,
      text: chunk.text,
      metadata: {
        sourceId: source.id,
        sourceTitle: source.title,
        stage,
        topic: source.topic || "general",
        pageNumber: chunk.pageNumber,
        chunkIndex: chunk.chunkIndex,
        sourceType: source.source_type || "unknown",
        geographicScope: source.geographic_scope || "unspecified",
        ragStatus: source.rag_status,
        limitations: (source.limitations || []).join("; "),
        ...(source.publication_year
          ? { publicationYear: source.publication_year }
          : {}),
        ...(source.source_url
          ? { sourceUrl: source.source_url }
          : {}),
        text: chunk.text
      }
    }));
}

async function ingestYoungAdulthoodKnowledge() {
  if (!process.env.MISTRAL_API_KEY) {
    throw new Error("MISTRAL_API_KEY is not configured");
  }

  if (!process.env.PINECONE_API_KEY) {
    throw new Error("PINECONE_API_KEY is not configured");
  }

  const metadata = loadMetadata();

  const eligibleSources = metadata.sources.filter((source) =>
    ALLOWED_STATUSES.has(source.rag_status)
  );

  console.log(`Eligible sources: ${eligibleSources.length}`);

  const allChunks = [];

  for (const source of eligibleSources) {
    console.log(`Preparing: ${source.title}`);

    const chunks = prepareSourceChunks(source, metadata.stage);

    console.log(`  Chunks: ${chunks.length}`);
    allChunks.push(...chunks);
  }

  if (allChunks.length === 0) {
    throw new Error("No eligible document chunks found");
  }

  console.log(`Total chunks to ingest: ${allChunks.length}`);

 
const index = pineconeIndex.namespace(NAMESPACE);

let uploaded = 0;

for (
  let start = 0;
  start < allChunks.length;
  start += EMBEDDING_BATCH_SIZE
) {
  const batch = allChunks.slice(
    start,
    start + EMBEDDING_BATCH_SIZE
  );

  const embeddings = await generateEmbeddings(
    batch.map((chunk) => chunk.text)
  );

  if (embeddings.length !== batch.length) {
    throw new Error("Embedding count does not match chunk count");
  }

  const documents = batch.map((chunk, index) => ({
    _id: chunk.id,
    values: embeddings[index],
    ...chunk.metadata,
  }));

  const response = await index.documents.upsert({
    documents,
  });

  uploaded += response.upsertedCount ?? batch.length;

  console.log(`Uploaded ${uploaded}/${allChunks.length} chunks`);
}

  console.log("Knowledge ingestion completed successfully.");

  return {
    stage: metadata.stage,
    eligibleSources: eligibleSources.length,
    totalChunks: allChunks.length,
    uploaded
  };
}

module.exports = {
  ingestYoungAdulthoodKnowledge
};
