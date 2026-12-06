const CATALOG_URL = "data/pix-items.json";
const API_LIST = "/.netlify/functions/list";
const API_CONTRIBUTE = "/.netlify/functions/contribute";
const API_ADMIN_DELETE = "/.netlify/functions/admin-delete";

const PIX_PAYLOAD =
  "00020126330014br.gov.bcb.pix0111472896658565204000053039865802BR5923CAMILA COLLADO CAPARROZ6009Sao Paulo62290525REC6B14D413979462834395576304D1A1";

let catalog = [];
let contributions = []; // [{id, itemId, itemName, name, contributedAt}]
let activeCategory = "Todos";
let currentGift = null;

const grid = document.getElementById("giftGrid");
const filtersEl = document.getElementById("filters");
const statusBar = document.getElementById("statusBar");
const toast = document.getElementById("toast");

/* ---------- Hero parallax ---------- */
(function setupHeroParallax() {
  const photo = document.getElementById("heroPhoto");
  const hero = document.querySelector(".hero");
  if (!photo || !hero) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let ticking = false;
  function update() {
    const progress = Math.min(1, Math.max(0, window.scrollY / hero.offsetHeight));
    photo.style.transform = `translate3d(0, ${progress * 60}px, 0)`;
    hero.style.opacity = String(1 - progress * 0.35);
    ticking = false;
  }
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true }
  );
})();

function money(v) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function showToast(msg, ms = 3200) {
  toast.textContent = msg;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add("show"));
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => (toast.hidden = true), 300);
  }, ms);
}

/* ---------- Scroll reveal ---------- */
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 }
);

function observeReveals(root = document) {
  root.querySelectorAll(".reveal:not(.visible)").forEach((el) => revealObserver.observe(el));
}

/* ---------- Modal open/close transitions ---------- */
function openModal(el) {
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add("open"));
}
function closeModal(el) {
  el.classList.remove("open");
  setTimeout(() => (el.hidden = true), 300);
}

async function fetchJSON(url, opts) {
  const res = await fetch(url, opts);
  if (!res.ok) {
    const err = new Error("request_failed");
    err.status = res.status;
    try { err.body = await res.json(); } catch (_) {}
    throw err;
  }
  return res.json();
}

async function loadCatalog() {
  catalog = await fetchJSON(CATALOG_URL);
}

async function loadContributions() {
  try {
    contributions = await fetchJSON(API_LIST);
  } catch (e) {
    contributions = contributions || [];
    if (!window.__warnedApi) {
      console.warn("Não foi possível carregar os registros de Pix (normal em preview local sem Netlify Functions).", e);
      window.__warnedApi = true;
    }
  }
}

function renderFilters() {
  const categories = ["Todos", ...new Set(catalog.map((g) => g.category))];
  filtersEl.innerHTML = "";
  categories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.className = "filter-chip" + (cat === activeCategory ? " active" : "");
    btn.textContent = cat;
    btn.onclick = () => { activeCategory = cat; render(); };
    filtersEl.appendChild(btn);
  });
}

function renderStatusBar() {
  const total = contributions.length;
  statusBar.textContent = total > 0
    ? `${total} Pix já chegaram com muito carinho ❤`
    : `Seja o primeiro Pix da lista ❤`;
}

function renderGrid() {
  grid.innerHTML = "";
  const items = catalog.filter((g) => activeCategory === "Todos" || g.category === activeCategory);

  items.forEach((gift, i) => {
    const card = document.createElement("div");
    card.className = "card reveal";
    card.style.transitionDelay = `${(i % 3) * 0.08}s`;

    card.innerHTML = `
      <div class="card-icon">${gift.icon || "🎁"}</div>
      <div class="card-category">${gift.category}</div>
      <h3 class="card-name">${gift.name}</h3>
      <p class="card-desc">${gift.joke}</p>
      <p class="card-value">a partir de <strong>${money(gift.value)}</strong></p>
      <button class="btn-primary" data-id="${gift.id}">Quero dar de Pix 💸</button>
    `;

    card.querySelector(".btn-primary").addEventListener("click", () => openReserveModal(gift));
    grid.appendChild(card);
  });

  observeReveals(grid);
}

function render() {
  renderFilters();
  renderStatusBar();
  renderGrid();
}

function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = str == null ? "" : str;
  return d.innerHTML;
}

function renderAdminOptions() {
  adminGiftSelect.innerHTML = contributions.length
    ? contributions
        .map((r) => {
          const when = new Date(r.contributedAt).toLocaleString("pt-BR");
          return `<option value="${r.id}">${escapeHtml(r.itemName)} — ${escapeHtml(r.name) || "anônimo"} (${when})</option>`;
        })
        .join("")
    : `<option value="">Nenhum registro ainda</option>`;
}

/* ---------- Pix modal ---------- */
const reserveModal = document.getElementById("reserveModal");
const modalGiftName = document.getElementById("modalGiftName");
const modalGiftJoke = document.getElementById("modalGiftJoke");
const modalGiftValue = document.getElementById("modalGiftValue");
const guestNameInput = document.getElementById("guestName");
const modalError = document.getElementById("modalError");

function openReserveModal(gift) {
  currentGift = gift;
  modalGiftName.textContent = gift.name;
  modalGiftJoke.textContent = gift.joke;
  modalGiftValue.textContent = `Sugestão de valor: ${money(gift.value)} (mas qualquer valor vale, viu?)`;
  guestNameInput.value = "";
  modalError.hidden = true;

  openModal(reserveModal);
  guestNameInput.focus();
}

document.getElementById("closeReserve").onclick = () => closeModal(reserveModal);
reserveModal.addEventListener("click", (e) => { if (e.target === reserveModal) closeModal(reserveModal); });

document.getElementById("copyPixCode").onclick = async () => {
  try {
    await navigator.clipboard.writeText(PIX_PAYLOAD);
    showToast("Código Pix copiado! Cola no app do seu banco 💳");
  } catch (e) {
    showToast("Não deu pra copiar automaticamente — selecione o código manualmente.");
  }
};

document.getElementById("confirmReserve").onclick = async () => {
  const name = guestNameInput.value.trim();
  modalError.hidden = true;

  try {
    await fetchJSON(API_CONTRIBUTE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: currentGift.id, itemName: currentGift.name, name }),
    });
    await loadContributions();
    closeModal(reserveModal);
    render();
    showToast(name ? `Muito obrigado, ${name}! ❤` : "Muito obrigado! ❤");
  } catch (e) {
    modalError.textContent = "Não foi possível confirmar agora. Tente novamente em instantes.";
    modalError.hidden = false;
  }
};

/* ---------- Admin modal ---------- */
const adminModal = document.getElementById("adminModal");
const adminGiftSelect = document.getElementById("adminGiftSelect");
const adminError = document.getElementById("adminError");
const adminSuccess = document.getElementById("adminSuccess");

document.getElementById("openAdmin").onclick = () => {
  adminError.hidden = true;
  adminSuccess.hidden = true;
  renderAdminOptions();
  document.getElementById("adminPassword").value = "";
  openModal(adminModal);
};
document.getElementById("closeAdmin").onclick = () => closeModal(adminModal);
adminModal.addEventListener("click", (e) => { if (e.target === adminModal) closeModal(adminModal); });

document.getElementById("confirmUnreserve").onclick = async () => {
  const id = adminGiftSelect.value;
  const password = document.getElementById("adminPassword").value;
  adminError.hidden = true;
  adminSuccess.hidden = true;
  if (!id) { adminError.textContent = "Selecione um registro."; adminError.hidden = false; return; }
  if (!password) { adminError.textContent = "Digite a senha."; adminError.hidden = false; return; }

  try {
    await fetchJSON(API_ADMIN_DELETE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, password }),
    });
    await loadContributions();
    renderAdminOptions();
    adminSuccess.textContent = "Registro removido com sucesso.";
    adminSuccess.hidden = false;
    render();
  } catch (e) {
    adminError.textContent = e.status === 401 ? "Senha incorreta." : "Não foi possível remover agora.";
    adminError.hidden = false;
  }
};

/* ---------- Init ---------- */
(async function init() {
  await loadCatalog();
  await loadContributions();
  render();
  observeReveals();
})();
