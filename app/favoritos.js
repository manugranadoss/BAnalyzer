/* ════════════════════════════════════════════════════════════════════════
   favoritos.js — biblioteca de anuncios favoritos con listas
 ════════════════════════════════════════════════════════════════════════ */

const PRESET_EMOJIS = ["📋","📱","💻","👗","👟","🎮","📦","🏠","🚗","📷","🎧","⭐","🔥","💎","🛒","🎯","📌","🧩","🎁","🔖"];
const PRESET_COLORS = [
  { value: "#FCA5A5", label: "Rojo" },
  { value: "#FDBA74", label: "Naranja" },
  { value: "#FCD34D", label: "Amarillo" },
  { value: "#86EFAC", label: "Verde" },
  { value: "#6EE7B7", label: "Esmeralda" },
  { value: "#7DD3FC", label: "Cielo" },
  { value: "#93C5FD", label: "Azul" },
  { value: "#C4B5FD", label: "Violeta" },
  { value: "#F9A8D4", label: "Rosa" },
  { value: "#D1D5DB", label: "Gris" },
];
const STATUS_LABELS = { saved: null, to_buy: "Por comprar", bought: "Comprado", discarded: "Descartado" };
const STATUS_CLASS  = { to_buy: "fav-status--to_buy", bought: "fav-status--bought", discarded: "fav-status--discarded" };

/* ── State ──────────────────────────────────────────────────────────────── */
let _favs        = [];
let _lists       = [];
let _activeList  = null;  // null = all
let _sortBy      = "date_desc";
let _searchQuery = "";
let _editingId   = null;
let _editingListId = null; // for list edit

/* ── Auth helpers ───────────────────────────────────────────────────────── */
async function apiFav(method, path, body) {
  const token = getToken();
  const opts  = { method, headers: { "Authorization": `Bearer ${token}` } };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(path, opts);
  return res.json();
}

/* ── Filtering / sorting ────────────────────────────────────────────────── */
function getFiltered() {
  let items = _favs.slice();

  if (_activeList) {
    items = items.filter(f => f.lists.some(l => l.id === _activeList));
  }

  if (_searchQuery) {
    const q = _searchQuery.toLowerCase();
    items = items.filter(f =>
      (f.title        || "").toLowerCase().includes(q) ||
      (f.product_name || "").toLowerCase().includes(q) ||
      (f.notes        || "").toLowerCase().includes(q)
    );
  }

  switch (_sortBy) {
    case "date_asc":   items.sort((a, b) => new Date(a.saved_at) - new Date(b.saved_at)); break;
    case "date_desc":  items.sort((a, b) => new Date(b.saved_at) - new Date(a.saved_at)); break;
    case "score_desc": items.sort((a, b) => (b.score  ?? -1) - (a.score  ?? -1)); break;
    case "profit_desc":items.sort((a, b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity)); break;
    case "price_asc":  items.sort((a, b) => (a.asking_price ?? Infinity) - (b.asking_price ?? Infinity)); break;
    case "price_desc": items.sort((a, b) => (b.asking_price ?? -1) - (a.asking_price ?? -1)); break;
  }

  return items;
}

/* ── Band class from score ─────────────────────────────────────────────── */
function bandClass(score) {
  if (score == null) return "fav-band--none";
  if (score >= 70)   return "fav-band--great";
  if (score >= 50)   return "fav-band--good";
  if (score >= 35)   return "fav-band--fair";
  return "fav-band--bad";
}
function scoreBadgeClass(score) {
  if (score == null) return "fav-score-badge--none";
  if (score >= 70)   return "fav-score-badge--great";
  if (score >= 35)   return "fav-score-badge--fair";
  return "fav-score-badge--bad";
}

/* ── Card HTML ──────────────────────────────────────────────────────────── */
function cardHtml(item) {
  const name   = item.title || item.product_name || "Anuncio sin título";
  const date   = item.saved_at
    ? new Date(item.saved_at).toLocaleDateString("es-ES", { day: "numeric", month: "short" })
    : "";
  const status = item.status || "saved";

  const profitHtml = item.profit != null
    ? `<span class="fav-profit ${item.profit >= 0 ? "fav-profit--pos" : "fav-profit--neg"}">${item.profit >= 0 ? "+" : ""}${Math.round(item.profit)}€</span>`
    : "";

  const noteHtml = item.notes
    ? `<p class="fav-card-note">"${item.notes}"</p>`
    : "";

  const listChips = (item.lists || []).slice(0, 3)
    .map(l => `<span class="fav-list-chip">${l.emoji} ${l.name}</span>`).join("");
  const listsHtml = listChips ? `<div class="fav-card-lists">${listChips}</div>` : "";

  const statusHtml = status !== "saved"
    ? `<span class="fav-status ${STATUS_CLASS[status] || ""}">${STATUS_LABELS[status]}</span>`
    : "";

  const editSvg   = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
  const linkSvg   = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
  const trashSvg  = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;

  return `
    <div class="fav-card" data-id="${item.favorite_id}">
      <span class="fav-band ${bandClass(item.score)}"></span>
      <div class="fav-card-body">
        <div class="fav-card-meta">
          <span class="chip">${item.marketplace || "—"}</span>
          ${item.score != null
            ? `<div class="fav-score-badge ${scoreBadgeClass(item.score)}">${item.score}</div>`
            : ""}
        </div>
        <p class="fav-card-title">${name}</p>
        <div class="fav-card-prices">
          <span class="fav-price">${item.asking_price != null ? formatEur(item.asking_price) : "—"}</span>
          ${profitHtml}
        </div>
        ${noteHtml}
        ${listsHtml}
      </div>
      <div class="fav-card-footer">
        <div class="fav-card-bottom-left">
          ${statusHtml}
          <span class="fav-card-date">${date}</span>
        </div>
        <div class="fav-card-actions">
          <button class="fav-act-btn" data-action="edit"   data-id="${item.favorite_id}" title="Personalizar">${editSvg}</button>
          ${item.url ? `<a  class="fav-act-btn" href="${item.url}" target="_blank" rel="noopener" title="Ver anuncio">${linkSvg}</a>` : ""}
          <button class="fav-act-btn fav-act-btn--danger" data-action="delete" data-id="${item.favorite_id}" title="Eliminar">${trashSvg}</button>
        </div>
      </div>
    </div>`;
}

/* ── Render grid ────────────────────────────────────────────────────────── */
function renderGrid() {
  const grid      = document.getElementById("fav-grid");
  const noResults = document.getElementById("fav-no-results");
  if (!grid) return;

  const items = getFiltered();
  if (items.length === 0) {
    grid.innerHTML = "";
    if (noResults) noResults.hidden = false;
  } else {
    grid.innerHTML = items.map(cardHtml).join("");
    if (noResults) noResults.hidden = true;
  }
}

/* ── Render sidebar ─────────────────────────────────────────────────────── */
function renderSidebar() {
  const nav     = document.getElementById("lists-nav");
  const section = document.getElementById("lists-section");
  const allBtn  = document.getElementById("nav-all");
  const countEl = document.getElementById("nav-all-count");

  if (countEl) countEl.textContent = _favs.length;

  if (allBtn) {
    allBtn.classList.toggle("fav-nav-item--active", _activeList === null);
    allBtn.style.background = _activeList === null ? "" : "";
  }

  if (!nav) return;

  if (_lists.length === 0) {
    if (section) section.hidden = true;
    nav.innerHTML = "";
    return;
  }

  if (section) section.hidden = false;

  const pencilSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
  const crossSvg  = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  nav.innerHTML = _lists.map(list => `
    <div class="fav-nav-item fav-nav-item--list ${_activeList === list.id ? "fav-nav-item--active" : ""}"
      role="button" tabindex="0" data-list="${list.id}" style="background:${list.color}">
      <span class="fav-nav-emoji">${list.emoji}</span>
      <span class="fav-nav-name">${list.name}</span>
      <span class="fav-nav-count">${list.item_count}</span>
      <div class="fav-nav-list-actions">
        <button class="fav-nav-action" data-edit-list="${list.id}" title="Editar lista" aria-label="Editar lista">${pencilSvg}</button>
        <button class="fav-nav-action fav-nav-action--danger" data-delete-list="${list.id}" title="Eliminar lista" aria-label="Eliminar lista">${crossSvg}</button>
      </div>
    </div>`).join("");

  const titleEl = document.getElementById("fav-toolbar-title");
  if (titleEl) {
    const active = _activeList ? _lists.find(l => l.id === _activeList) : null;
    titleEl.textContent = active ? `${active.emoji} ${active.name}` : "Todos los favoritos";
  }
}

/* ── Delete favorite ────────────────────────────────────────────────────── */
async function deleteFavorite(favoriteId) {
  if (!confirm("¿Eliminar este favorito?")) return;
  const fav = _favs.find(f => f.favorite_id === favoriteId);
  await apiFav("DELETE", `/api/favorites/${favoriteId}`);
  _favs = _favs.filter(f => f.favorite_id !== favoriteId);
  for (const fl of (fav?.lists || [])) {
    const list = _lists.find(l => l.id === fl.id);
    if (list) list.item_count = Math.max(0, list.item_count - 1);
  }
  document.getElementById("nav-all-count").textContent = _favs.length;
  renderSidebar();
  renderGrid();
}

/* ── Edit favorite modal ────────────────────────────────────────────────── */
function openEditModal(favoriteId) {
  const item = _favs.find(f => f.favorite_id === favoriteId);
  if (!item) return;
  _editingId = favoriteId;

  const modal   = document.getElementById("edit-modal");
  const nameEl  = document.getElementById("edit-modal-name");
  const notesEl = document.getElementById("edit-notes");
  const statEl  = document.getElementById("edit-status");
  const checksEl= document.getElementById("edit-lists-checks");
  const errEl   = document.getElementById("edit-form-error");

  if (nameEl)  nameEl.textContent = item.title || item.product_name || "Anuncio sin título";
  if (notesEl) notesEl.value = item.notes || "";
  if (statEl)  statEl.value  = item.status || "saved";
  if (errEl)   errEl.hidden  = true;

  if (checksEl) {
    if (_lists.length === 0) {
      checksEl.innerHTML = `<p class="edit-lists-empty">Crea una lista para organizar tus favoritos.</p>`;
    } else {
      const itemListIds = new Set((item.lists || []).map(l => l.id));
      checksEl.innerHTML = _lists.map(l => `
        <label class="list-check-item">
          <input type="checkbox" value="${l.id}" ${itemListIds.has(l.id) ? "checked" : ""}/>
          <span class="list-check-icon">${l.emoji}</span>
          <span>${l.name}</span>
        </label>`).join("");
    }
  }

  modal.hidden = false;
  document.body.style.overflow = "hidden";
  setTimeout(() => notesEl?.focus(), 80);
}

function closeEditModal() {
  document.getElementById("edit-modal").hidden = true;
  document.body.style.overflow = "";
  _editingId = null;
}

async function saveEditModal(e) {
  e.preventDefault();
  if (!_editingId) return;

  const item    = _favs.find(f => f.favorite_id === _editingId);
  const errEl   = document.getElementById("edit-form-error");
  const btn     = e.target.querySelector("button[type=submit]");
  const notes   = document.getElementById("edit-notes").value.trim() || null;
  const status  = document.getElementById("edit-status").value;
  const checked = [...document.querySelectorAll("#edit-lists-checks input:checked")].map(el => el.value);
  const before  = new Set((item.lists || []).map(l => l.id));
  const after   = new Set(checked);

  errEl.hidden   = true;
  btn.disabled   = true;
  btn.textContent = "Guardando…";

  try {
    await apiFav("PATCH", `/api/favorites/${_editingId}`, { notes, status });

    const adds    = [...after].filter(id => !before.has(id));
    const removes = [...before].filter(id => !after.has(id));
    await Promise.all([
      ...adds.map(listId    => apiFav("POST",   `/api/lists/${listId}/items`, { favoriteId: _editingId })),
      ...removes.map(listId => apiFav("DELETE", `/api/lists/${listId}/items/${_editingId}`)),
    ]);

    // Refresh local state
    item.notes  = notes;
    item.status = status;
    item.lists  = _lists.filter(l => after.has(l.id)).map(l => ({ id: l.id, name: l.name, emoji: l.emoji, color: l.color }));

    // Update list item_counts
    adds.forEach(id    => { const l = _lists.find(x => x.id === id); if (l) l.item_count++; });
    removes.forEach(id => { const l = _lists.find(x => x.id === id); if (l) l.item_count = Math.max(0, l.item_count - 1); });

    closeEditModal();
    renderSidebar();
    renderGrid();
  } catch {
    errEl.textContent = "Error al guardar. Inténtalo de nuevo.";
    errEl.hidden = false;
  } finally {
    btn.disabled    = false;
    btn.textContent = "Guardar cambios";
  }
}

/* ── List create / edit modal ───────────────────────────────────────────── */
let _selectedEmoji = "📋";
let _selectedColor = "#93C5FD";

function buildPickersHtml() {
  const emojiPicker = document.getElementById("emoji-picker");
  const colorPicker = document.getElementById("color-picker");
  if (!emojiPicker || !colorPicker) return;

  emojiPicker.innerHTML = PRESET_EMOJIS.map(e =>
    `<button type="button" class="emoji-opt ${e === _selectedEmoji ? "emoji-opt--selected" : ""}" data-emoji="${e}">${e}</button>`
  ).join("");

  colorPicker.innerHTML = PRESET_COLORS.map(c =>
    `<button type="button" class="color-opt ${c.value === _selectedColor ? "color-opt--selected" : ""}"
      data-color="${c.value}" style="background:${c.value}"
      title="${c.label}"></button>`
  ).join("");
}

function openListModal(listId = null) {
  _editingListId  = listId;
  _selectedEmoji  = "📋";
  _selectedColor  = "#93C5FD";

  const modal   = document.getElementById("list-modal");
  const eyebrow = document.getElementById("list-modal-eyebrow");
  const title   = document.getElementById("list-modal-title");
  const nameEl  = document.getElementById("list-name");
  const btnEl   = document.getElementById("list-form-btn");
  const errEl   = document.getElementById("list-form-error");

  if (listId) {
    const lst = _lists.find(l => l.id === listId);
    if (lst) {
      _selectedEmoji = lst.emoji;
      _selectedColor = lst.color;
      if (nameEl) nameEl.value = lst.name;
    }
    if (eyebrow) eyebrow.textContent = "Editar lista";
    if (title)   title.textContent   = "Editar lista";
    if (btnEl)   btnEl.textContent   = "Guardar cambios";
  } else {
    if (nameEl) nameEl.value = "";
    if (eyebrow) eyebrow.textContent = "Nueva lista";
    if (title)   title.textContent   = "Crear lista";
    if (btnEl)   btnEl.textContent   = "Crear lista";
  }

  if (errEl) errEl.hidden = true;
  buildPickersHtml();
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  setTimeout(() => nameEl?.focus(), 80);
}

function closeListModal() {
  document.getElementById("list-modal").hidden = true;
  document.body.style.overflow = "";
  _editingListId = null;
}

async function saveListModal(e) {
  e.preventDefault();
  const name  = document.getElementById("list-name").value.trim();
  const errEl = document.getElementById("list-form-error");
  const btn   = e.target.querySelector("button[type=submit]");
  if (!name) { errEl.textContent = "Introduce un nombre."; errEl.hidden = false; return; }

  errEl.hidden   = true;
  btn.disabled   = true;
  btn.textContent = _editingListId ? "Guardando…" : "Creando…";

  try {
    if (_editingListId) {
      await apiFav("PATCH", `/api/lists/${_editingListId}`, { name, emoji: _selectedEmoji, color: _selectedColor });
      const lst = _lists.find(l => l.id === _editingListId);
      if (lst) { lst.name = name; lst.emoji = _selectedEmoji; lst.color = _selectedColor; }
    } else {
      const res = await apiFav("POST", "/api/lists", { name, emoji: _selectedEmoji, color: _selectedColor });
      if (!res.ok) { errEl.textContent = res.error || "Error al crear la lista."; errEl.hidden = false; return; }
      _lists.push(res.list);
    }
    closeListModal();
    renderSidebar();
  } catch {
    errEl.textContent = "Error de red. Inténtalo de nuevo.";
    errEl.hidden = false;
  } finally {
    btn.disabled    = false;
    btn.textContent = _editingListId ? "Guardar cambios" : "Crear lista";
  }
}

async function deleteList(listId) {
  if (!confirm("¿Eliminar esta lista? Los favoritos no se borrarán.")) return;
  await apiFav("DELETE", `/api/lists/${listId}`);
  _lists = _lists.filter(l => l.id !== listId);
  if (_activeList === listId) _activeList = null;
  renderSidebar();
  renderGrid();
}

/* ── Event delegation ───────────────────────────────────────────────────── */
function initInteractions() {
  // Grid: edit / delete buttons
  document.getElementById("fav-grid")?.addEventListener("click", e => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    if (btn.dataset.action === "edit")   openEditModal(btn.dataset.id);
    if (btn.dataset.action === "delete") deleteFavorite(btn.dataset.id);
  });

  // Sidebar: list filter + list edit/delete
  document.getElementById("fav-content")?.addEventListener("click", e => {
    const editListBtn = e.target.closest("[data-edit-list]");
    if (editListBtn) { e.stopPropagation(); openListModal(editListBtn.dataset.editList); return; }

    const delBtn = e.target.closest("[data-delete-list]");
    if (delBtn) { e.stopPropagation(); deleteList(delBtn.dataset.deleteList); return; }

    const navItem = e.target.closest("[data-list]");
    if (!navItem) return;
    _activeList = navItem.dataset.list || null;
    renderSidebar();
    renderGrid();
  });

  document.getElementById("fav-content")?.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const navItem = e.target.closest("[data-list]");
    if (!navItem || e.target.closest("[data-edit-list], [data-delete-list]")) return;
    e.preventDefault();
    _activeList = navItem.dataset.list || null;
    renderSidebar();
    renderGrid();
  });

  // New list button
  document.getElementById("new-list-btn")?.addEventListener("click", () => openListModal());

  // Sort + search
  document.getElementById("fav-sort")?.addEventListener("change", e => {
    _sortBy = e.target.value;
    renderGrid();
  });
  document.getElementById("fav-search")?.addEventListener("input", e => {
    _searchQuery = e.target.value.trim();
    renderGrid();
  });

  // Edit favorite modal
  document.getElementById("edit-modal-close")?.addEventListener("click", closeEditModal);
  document.getElementById("edit-modal")?.addEventListener("click", e => { if (e.target.id === "edit-modal") closeEditModal(); });
  document.getElementById("edit-form")?.addEventListener("submit", saveEditModal);

  // List modal
  document.getElementById("list-modal-close")?.addEventListener("click", closeListModal);
  document.getElementById("list-modal")?.addEventListener("click", e => { if (e.target.id === "list-modal") closeListModal(); });
  document.getElementById("list-form")?.addEventListener("submit", saveListModal);

  // Emoji / color pickers (delegated)
  document.getElementById("emoji-picker")?.addEventListener("click", e => {
    const btn = e.target.closest("[data-emoji]");
    if (!btn) return;
    _selectedEmoji = btn.dataset.emoji;
    document.querySelectorAll(".emoji-opt").forEach(el => el.classList.toggle("emoji-opt--selected", el.dataset.emoji === _selectedEmoji));
  });
  document.getElementById("color-picker")?.addEventListener("click", e => {
    const btn = e.target.closest("[data-color]");
    if (!btn) return;
    _selectedColor = btn.dataset.color;
    document.querySelectorAll(".color-opt").forEach(el => el.classList.toggle("color-opt--selected", el.dataset.color === _selectedColor));
  });

  // Esc key
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!document.getElementById("edit-modal")?.hidden)  closeEditModal();
    if (!document.getElementById("list-modal")?.hidden)  closeListModal();
  });
}

/* ── Main load ──────────────────────────────────────────────────────────── */
async function loadFavoritos() {
  const loading = document.getElementById("fav-loading");
  const noAuth  = document.getElementById("fav-no-auth");
  const empty   = document.getElementById("fav-empty");
  const content = document.getElementById("fav-content");

  noAuth.hidden  = true;
  empty.hidden   = true;
  content.hidden = true;
  loading.hidden = false;

  const showNoAuth = () => {
    loading.hidden = true;
    noAuth.hidden  = false;
    const btn = document.getElementById("fav-login-btn");
    if (btn) btn.onclick = () => openModal("login");
    window.__afterLogin = () => { window.__afterLogin = null; loadFavoritos(); };
  };

  if (!getUser()) { showNoAuth(); return; }

  try {
    const meRes = await fetch("/api/auth/me", {
      headers: { "Authorization": `Bearer ${getToken()}` },
    }).then(r => r.json());
    if (!meRes.ok) { clearSession(); showNoAuth(); return; }

    const headers = { "Authorization": `Bearer ${getToken()}` };
    const [favsRes, listsRes] = await Promise.all([
      fetch("/api/favorites", { headers }).then(r => r.json()),
      fetch("/api/lists",     { headers }).then(r => r.json()),
    ]);

    _favs  = favsRes.items  || [];
    _lists = listsRes.items || [];

    loading.hidden = true;
    window.__afterLogout = () => { window.__afterLogout = null; loadFavoritos(); };

    if (_favs.length === 0) {
      empty.hidden = false;
      renderHeader();
      return;
    }

    content.hidden = false;
    renderSidebar();
    renderGrid();
    initInteractions();
    renderHeader();
  } catch {
    loading.hidden = true;
    noAuth.hidden  = false;
  }
}

document.addEventListener("DOMContentLoaded", loadFavoritos);
