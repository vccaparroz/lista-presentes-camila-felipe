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

  // onlyIfNew faz a checagem e a gravação de forma atômica no servidor do Netlify,
  // então não existe janela de corrida entre "ler" e "gravar" mesmo com várias
  // pessoas clicando ao mesmo tempo no mesmo presente.
  const record = { name, store: store_, reservedAt: new Date().toISOString() };
  const { modified } = await store.setJSON(id, record, { onlyIfNew: true });

  if (!modified) {
    const existing = await store.get(id, { type: "json" });
    return {
      statusCode: 409,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "already_reserved", reservedBy: existing ? existing.name : null }),
    };
  }

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ok: true, record }),
  };
};
