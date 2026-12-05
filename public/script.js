const CATALOG_URL = "data/gifts.json";
const API_LIST = "/.netlify/functions/gifts";
const API_RESERVE = "/.netlify/functions/reserve";
const API_UNRESERVE = "/.netlify/functions/unreserve";

let catalog = [];
let reservations = {}; // { giftId: { name, store, reservedAt } }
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

async function loadReservations() {
  try {
    reservations = await fetchJSON(API_LIST);
  } catch (e) {
    // Função ainda não publicada (ex.: pré-visualização local) — segue sem reservas.
    reservations = reservations || {};
    if (!window.__warnedApi) {
      console.warn("Não foi possível carregar reservas (normal em preview local sem Netlify Functions).", e);
      window.__warnedApi = true;
    }
  }
}

function bestStoreIndex(stores) {
  let best = 0;
  stores.forEach((s, i) => { if (s.price < stores[best].price) best = i; });
  return best;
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
  const total = catalog.length;
  const catalogIds = new Set(catalog.map((g) => g.id));
  const taken = Object.keys(reservations).filter((id) => catalogIds.has(id)).length;
  statusBar.textContent = `${taken} de ${total} presentes já têm um convidado especial ❤`;
}

function renderGrid() {
  grid.innerHTML = "";
  const items = catalog.filter((g) => activeCategory === "Todos" || g.category === activeCategory);

  items.forEach((gift, i) => {
    const reserved = reservations[gift.id];
    const card = document.createElement("div");
    card.className = "card reveal" + (reserved ? " reserved" : "");
    card.style.transitionDelay = `${(i % 3) * 0.08}s`;

    const bestIdx = bestStoreIndex(gift.stores);

    const storeListHtml = gift.stores
      .map((s, i) => {
        const isBest = i === bestIdx && gift.stores.length > 1;
        const inner = `
          <span class="store-label">${s.label}${isBest ? '<span class="store-best-badge">melhor preço</span>' : ""}</span>
          <span class="store-price">${money(s.price)}</span>`;
        return s.url && s.url !== "#"
          ? `<a class="store-row${isBest ? " best" : ""}" href="${s.url}" target="_blank" rel="noopener">${inner}</a>`
          : `<div class="store-row${isBest ? " best" : ""}">${inner}</div>`;
      })
      .join("");

    card.innerHTML = `
      <div class="card-icon">${gift.icon || "🎁"}</div>
      <div class="card-category">${gift.category}</div>
      <h3 class="card-name">${gift.name}</h3>
      <p class="card-desc">${gift.description}</p>
      <div class="store-list">${storeListHtml}</div>
      ${
        reserved
          ? `<div class="reserved-ribbon">Presente já escolhido por<br><strong>${escapeHtml(reserved.name)}</strong> ❤ Obrigado!</div>`
          : `<button class="btn-primary" data-id="${gift.id}">Quero presentear 🎁</button>`
      }
    `;

    if (!reserved) {
      card.querySelector(".btn-primary").addEventListener("click", () => openReserveModal(gift));
    }
    grid.appendChild(card);
  });

  observeReveals(grid);
}

function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function render() {
  renderFilters();
  renderStatusBar();
  renderGrid();
}

/* ---------- Reserve modal ---------- */
const reserveModal = document.getElementById("reserveModal");
const modalGiftName = document.getElementById("modalGiftName");
const modalStores = document.getElementById("modalStores");
const guestNameInput = document.getElementById("guestName");
const modalError = document.getElementById("modalError");

function openReserveModal(gift) {
  currentGift = gift;
  modalGiftName.textContent = gift.name;
  guestNameInput.value = "";
  modalError.hidden = true;

  const bestIdx = bestStoreIndex(gift.stores);
  modalStores.innerHTML = gift.stores
    .map((s, i) => `
      <label class="store-option${i === bestIdx && gift.stores.length > 1 ? " best" : ""}">
        <input type="radio" name="storeChoice" value="${i}" ${i === bestIdx ? "checked" : ""}>
        ${s.label} — ${money(s.price)} ${i === bestIdx && gift.stores.length > 1 ? "⭐" : ""}
      </label>
    `)
    .join("");

  openModal(reserveModal);
  guestNameInput.focus();
}

document.getElementById("closeReserve").onclick = () => closeModal(reserveModal);
reserveModal.addEventListener("click", (e) => { if (e.target === reserveModal) closeModal(reserveModal); });

document.getElementById("confirmReserve").onclick = async () => {
  const name = guestNameInput.value.trim();
  modalError.hidden = true;
  if (!name) {
    modalError.textContent = "Por favor, digite seu nome.";
    modalError.hidden = false;
    return;
  }
  const chosen = modalStores.querySelector("input[name=storeChoice]:checked");
  const storeLabel = chosen ? currentGift.stores[Number(chosen.value)].label : null;

  try {
    const res = await fetchJSON(API_RESERVE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: currentGift.id, name, store: storeLabel }),
    });
    reservations[currentGift.id] = res.record;
    closeModal(reserveModal);
    render();
    showToast("Presente reservado! Obrigado, " + name + " ❤");
  } catch (e) {
    if (e.status === 409) {
      modalError.textContent = "Ops! Alguém acabou de reservar este presente. Escolha outro ♡";
      await loadReservations();
      render();
    } else {
      modalError.textContent = "Não foi possível confirmar agora. Tente novamente em instantes.";
    }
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
  const reservedIds = Object.keys(reservations);
  adminGiftSelect.innerHTML = reservedIds.length
    ? reservedIds
        .map((id) => {
          const g = catalog.find((c) => c.id === id);
          const r = reservations[id];
          return `<option value="${id}">${g ? g.name : id} — ${r.name}</option>`;
        })
        .join("")
    : `<option value="">Nenhum presente reservado ainda</option>`;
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
  if (!id) { adminError.textContent = "Selecione um presente."; adminError.hidden = false; return; }
  if (!password) { adminError.textContent = "Digite a senha."; adminError.hidden = false; return; }

  try {
    await fetchJSON(API_UNRESERVE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, password }),
    });
    delete reservations[id];
    adminSuccess.textContent = "Reserva cancelada com sucesso.";
    adminSuccess.hidden = false;
    render();
  } catch (e) {
    adminError.textContent = e.status === 401 ? "Senha incorreta." : "Não foi possível cancelar agora.";
    adminError.hidden = false;
  }
};

/* ---------- Init ---------- */
(async function init() {
  await loadCatalog();
  await loadReservations();
  render();
  observeReveals();
})();
