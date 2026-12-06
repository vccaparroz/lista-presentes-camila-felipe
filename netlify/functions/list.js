const { connectLambda, getStore } = require("@netlify/blobs");

const STORE_NAME = "contribuicoes-pix";

exports.handler = async (event) => {
  connectLambda(event);
  const store = getStore(STORE_NAME);
  const { blobs } = await store.list();

  const records = [];
  await Promise.all(
    blobs.map(async ({ key }) => {
      const value = await store.get(key, { type: "json" });
      if (value) records.push({ id: key, ...value });
    })
  );

  records.sort((a, b) => (a.contributedAt < b.contributedAt ? 1 : -1));

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(records),
  };
};
