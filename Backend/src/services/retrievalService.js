
const { pineconeIndex } = require("../config/pinecone");
const { generateEmbedding } = require("./embeddingService");

const NAMESPACE = "young_adulthood";
const TOP_K = 5;

// Initial threshold; we'll calibrate it using actual Pinecone scores.
const DEFAULT_MIN_SCORE = 0.35;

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
  const queryEmbedding = await generateEmbedding(question.trim());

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

  const matches = (response.matches || []).map((match) => ({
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

  return {
    namespace: NAMESPACE,
    totalMatches: matches.length,
    bestScore: matches.length ? matches[0].score : null,
    matches,
  };
}

module.exports = {
  retrieveRelevantChunks,
};
