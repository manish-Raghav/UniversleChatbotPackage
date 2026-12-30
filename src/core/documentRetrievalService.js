
function normalizeQuery(question) {
  return question
    .normalize("NFKC")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeResults(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.results)) return response.results;
  if (Array.isArray(response?.matches)) return response.matches;
  if (Array.isArray(response?.result?.hits)) return response.result.hits;

  return [];
}

function buildMetadataFilter({
  category,
  categories,
  customFilter
}) {  
  const conditions = [];

  const selectedCategories =
    categories ?? (category ? [category] : []);

  if (selectedCategories.length > 0) {
    conditions.push({
      category: { $in: selectedCategories }
    });
  }

  if (customFilter && Object.keys(customFilter).length > 0) {
    conditions.push(customFilter);
  }

  if (conditions.length === 0) return undefined;
  if (conditions.length === 1) return conditions[0];

  return { $and: conditions };
}

export function createDocumentRetrievalService({
  searchDocuments,
  defaults = {}
}) {
  if (typeof searchDocuments !== "function") {
    throw new Error("searchDocuments must be a function.");
  }

  const config = {
    topK: 5,
    maxTopK: 10,
    ...defaults
  };

  async function retrieveDocuments({
    question,
    category,
    categories,
    topK = config.topK,
    filter
  }) {
    if (typeof question !== "string" || !question.trim()) {
      throw new Error("A valid question is required.");
    }

    if (!Number.isInteger(topK) || topK < 1) {
      throw new Error("topK must be a positive integer.");
    }

    const retrievalQuery = normalizeQuery(question);
    const safeTopK = Math.min(topK, config.maxTopK);

    const metadataFilter = buildMetadataFilter({
      category,
      categories,
      customFilter: filter
    });

    const startedAt = Date.now();

    const response = await searchDocuments({
      query: retrievalQuery,
      topK: safeTopK,
      filter: metadataFilter,
      includeFields: [
        "chunk_text",
        "documentId",
        "chunkIndex",
        "category",
        "title"
      ]
    });

    const retrievalTime = Date.now() - startedAt;

    const results = normalizeResults(response)
      .map((item) => ({
        ...item,
        score: item.score ?? item._score ?? item.similarity
      }))
      .filter((item) => typeof item.score === "number")
      .sort((a, b) => b.score - a.score);

    return {
      query: retrievalQuery,
      results,
      totalResults: results.length,
      retrievalTime,
      topK: safeTopK
    };
  }

  return {
    retrieveDocuments
  };
}
