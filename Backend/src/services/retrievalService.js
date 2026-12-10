
const { pineconeIndex } = require("../config/pinecone");
const { generateEmbedding } = require("./embeddingService");

const NAMESPACE = "young_adulthood";
const TOP_K = 5;

const INCLUDED_FIELDS = [
  "text",
  "sourceId",
  "sourceTitle",
  "sourceUrl",
  "topic",
  "stage",
  "pageNumber",
  "geographicScope",
  "ragStatus",
  "limitations",
  "publicationYear",
];

async function retrieveRelevantChunks(question, options = {}) {
  if (typeof question !== "string" || !question.trim()) {
    throw new Error("A valid question is required");
  }

  const topK = options.topK || TOP_K;

  // Generate an embedding for the user's question.
  const queryEmbedding = await generateEmbedding(question.trim());

  // Search the young adulthood knowledge namespace.
  const index = pineconeIndex.namespace(NAMESPACE);

  const response = await index.documents.search({
    scoreBy: [
      {
        type: "dense_vector",
        field: "values",
        values: queryEmbedding,
      },
    ],
    topK,
    includeFields: INCLUDED_FIELDS,
  });

  return (response.matches || []).map((match) => ({
    id: match._id,
    score: match._score,
    text: match.text || "",
    sourceId: match.sourceId,
    sourceTitle: match.sourceTitle,
    sourceUrl: match.sourceUrl,
    topic: match.topic,
    stage: match.stage,
    pageNumber: match.pageNumber,
    geographicScope: match.geographicScope,
    ragStatus: match.ragStatus,
    limitations: match.limitations,
    publicationYear: match.publicationYear,
  }));
}

module.exports = {
  retrieveRelevantChunks,
};
