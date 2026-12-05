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
  const name = String(payload.name || "").trim().slice(0, 80);
  const store_ = String(payload.store || "").trim().slice(0, 120) || null;

  if (!id || !name) {
    return { statusCode: 400, body: JSON.stringify({ error: "missing_fields" }) };
  }

  const store = getStore(STORE_NAME);

  // Checagem otimista: numa lista de casamento o volume de cliques simultâneos
  // no mesmo item é baixíssimo, então um pequeno intervalo entre "ler" e "gravar"
  // é um risco aceitável aqui (não é um checkout financeiro).
  const existing = await store.get(id, { type: "json" });
  if (existing) {
    return {
      statusCode: 409,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "already_reserved", reservedBy: existing.name }),
    };
  }

  const record = { name, store: store_, reservedAt: new Date().toISOString() };
  await store.setJSON(id, record);

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ok: true, record }),
  };
};
