const { connectLambda, getStore } = require("@netlify/blobs");

const STORE_NAME = "reservas-presentes";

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

  const id = String(payload.id || "").trim();
  const password = String(payload.password || "");

  if (!id || !password) {
    return { statusCode: 400, body: JSON.stringify({ error: "missing_fields" }) };
  }

  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return { statusCode: 500, body: JSON.stringify({ error: "admin_password_not_configured" }) };
  }
  if (password !== expected) {
    return { statusCode: 401, body: JSON.stringify({ error: "wrong_password" }) };
  }

  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  await store.delete(id);

  return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ok: true }) };
};
