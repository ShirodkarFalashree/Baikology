
const mistralClientPromise = import("@mistralai/mistralai").then(
  ({ Mistral }) => {
    if (!process.env.MISTRAL_API_KEY) {
      throw new Error("MISTRAL_API_KEY is not configured");
    }

    return new Mistral({
      apiKey: process.env.MISTRAL_API_KEY,
    });
  }
);

module.exports = { mistralClientPromise };
