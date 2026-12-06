const crypto = require("crypto");
const { connectLambda, getStore } = require("@netlify/blobs");

const STORE_NAME = "contribuicoes-pix";

exports.handler = async (event) => {
  connectLambda(event);
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "method_not_allowed" }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (_) {
    return { statusCode: 400, body: JSON.stringify({ error: "invalid_json" }) };
  }

  const itemId = String(payload.itemId || "").trim();
  const itemName = String(payload.itemName || "").trim().slice(0, 120);
  const name = String(payload.name || "").trim().slice(0, 80) || null;

  if (!itemId || !itemName) {
    return { statusCode: 400, body: JSON.stringify({ error: "missing_fields" }) };
  }

  const store = getStore(STORE_NAME);
  const id = `${Date.now()}-${crypto.randomUUID()}`;
  const record = { itemId, itemName, name, contributedAt: new Date().toISOString() };
  await store.setJSON(id, record);

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ok: true, id, record }),
  };
};
