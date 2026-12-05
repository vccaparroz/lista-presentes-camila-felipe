const { connectLambda, getStore } = require("@netlify/blobs");

const STORE_NAME = "reservas-presentes";

exports.handler = async (event) => {
  connectLambda(event);
  const store = getStore(STORE_NAME);
  const { blobs } = await store.list();

  const result = {};
  await Promise.all(
    blobs.map(async ({ key }) => {
      const value = await store.get(key, { type: "json" });
      if (value) result[key] = value;
    })
  );

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(result),
  };
};
