const VK_API = "https://api.vk.com/method";
const VK_VERSION = "5.199";
const TOKEN_KEY = "vk-reader-token";
const PAGE_SIZE = 50;

const state = {
  token: sessionStorage.getItem(TOKEN_KEY) || "",
  connected: false,
  loading: false,
  error: "",
  conversations: [],
  profiles: {},
  groups: {},
  activePeerId: null,
  activeTitle: "",
  messages: [],
  nextOffset: 0,
  hasMore: false,
  query: "",
  search: "",
};

const app = document.querySelector("#app");
const tg = window.Telegram?.WebApp;
if (tg) { tg.ready(); tg.expand(); tg.MainButton?.hide(); }

const escapeHtml = (value = "") => String(value)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
const formatDate = (unix) => unix ? new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(unix * 1000)) : "";
const formatBytes = (bytes = 0) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} КБ` : `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
const safeUrl = (url = "") => /^https?:\/\//i.test(url) ? url : "#";

function apiError(error) {
  const code = error?.error_code ? ` (${error.error_code})` : "";
  return `${error?.error_msg || "VK API вернул ошибку"}${code}`;
}

async function vk(method, params = {}) {
  if (!state.token) throw new Error("Вставьте VK access token.");
  return new Promise((resolve, reject) => {
    const callbackName = `__vkReader_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const query = new URLSearchParams({ ...params, access_token: state.token, v: VK_VERSION, callback: callbackName });
    const script = document.createElement("script");
    let settled = false;
    const finish = (handler, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
      handler(value);
    };
    const timeout = setTimeout(() => finish(reject, new Error("VK API не ответил за 15 секунд. Проверьте токен и доступ к api.vk.com.")), 15000);
    window[callbackName] = (data) => data?.error ? finish(reject, new Error(apiError(data.error))) : finish(resolve, data?.response);
    script.onerror = () => finish(reject, new Error("VK API недоступен из браузера. Проверьте интернет, токен и блокировщики запросов."));
    script.src = `${VK_API}/${method}?${query.toString()}`;
    document.head.appendChild(script);
  });
}

function topbar() {
  return `<header class="topbar"><div class="brand"><span class="brand-mark">VK</span><span><strong>VK Reader</strong><small>личные сообщения</small></span></div><span class="status-pill"><i class="status-dot"></i>${state.connected ? "подключено" : "локальный режим"}</span></header>`;
}

function loginView() {
  return `${topbar()}<section class="hero hero-login"><div class="hero-orbit" aria-hidden="true">↗</div><p class="eyebrow">read only · без отметки о прочтении</p><h1>Ваши диалоги<br />остаются непрочитанными.</h1><p>Вставьте пользовательский VK access token с правом <code>messages</code>. Токен используется только в этом браузере и не сохраняется в GitHub.</p></section><section class="panel login-panel"><label class="field-label" for="vk-token">VK access token</label><div class="token-row"><input class="text-input" id="vk-token" type="password" autocomplete="off" spellcheck="false" placeholder="vk1.a...." value="${escapeHtml(state.token)}" /><button class="icon-button" data-action="toggle-token" aria-label="Показать токен">◉</button></div><div class="privacy-note"><span>●</span><span>Токен хранится только до закрытия вкладки. Приложение не вызывает <code>messages.markAsRead</code>, отправку, удаление или изменение сообщений.</span></div><button class="primary-button full" data-action="connect">Загрузить диалоги <span>→</span></button>${state.error ? `<p class="error-note">${escapeHtml(state.error)}</p>` : ""}</section><section class="info-grid"><div><strong>0</strong><span>изменений</span></div><div><strong>∞</strong><span>истории</span></div><div><strong>50</strong><span>диалогов за раз</span></div></section>`;
}

function displayName(peerId) {
  const id = Number(peerId);
  if (id < 0) return state.groups[Math.abs(id)]?.name || `Сообщество ${Math.abs(id)}`;
  const profile = state.profiles[id];
  return profile ? `${profile.first_name} ${profile.last_name}`.trim() : `Пользователь ${id}`;
}
function avatar(peerId) {
  const id = Number(peerId);
  return id < 0 ? state.groups[Math.abs(id)]?.photo_100 : state.profiles[id]?.photo_100;
}
function peerInitials(peerId) { return displayName(peerId).split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase(); }

function avatarHtml(peerId, size = "") {
  const image = avatar(peerId);
  return image ? `<img class="avatar ${size}" src="${safeUrl(image)}" alt="" />` : `<span class="avatar ${size}">${escapeHtml(peerInitials(peerId))}</span>`;
}

function conversationsView() {
  const shown = state.conversations.filter((item) => {
    const title = displayName(item.conversation.peer.id).toLowerCase();
    return !state.query || title.includes(state.query.toLowerCase()) || (item.last_message?.text || "").toLowerCase().includes(state.query.toLowerCase());
  });
  return `${topbar()}<section class="reader-head"><div><p class="eyebrow">inbox</p><h1>Диалоги</h1><p class="muted">Нажатие не меняет статус прочтения в VK.</p></div><button class="secondary-button compact" data-action="logout">Очистить токен</button></section><div class="search-wrap"><span>⌕</span><input id="dialog-search" type="search" placeholder="Поиск по диалогам" value="${escapeHtml(state.query)}" /></div><section class="conversation-list">${shown.length ? shown.map(conversationCard).join("") : `<div class="empty-note">Ничего не найдено.</div>`}</section>${state.error ? `<p class="error-note">${escapeHtml(state.error)}</p>` : ""}`;
}

function conversationCard(item) {
  const conversation = item.conversation;
  const peerId = conversation.peer.id;
  const last = item.last_message || {};
  const unread = conversation.unread_count || 0;
  return `<button class="conversation-card" data-peer="${peerId}" data-title="${escapeHtml(displayName(peerId))}">${avatarHtml(peerId)}<span class="conversation-copy"><strong>${escapeHtml(displayName(peerId))}</strong><span>${escapeHtml(last.text || attachmentSummary(last) || "Вложение")}</span></span><span class="conversation-meta"><small>${formatDate(last.date)}</small>${unread ? `<b>${unread}</b>` : ""}</span></button>`;
}

function readerHeader() {
  return `<header class="reader-head chat-head"><button class="back-button" data-action="back">‹</button><div>${avatarHtml(state.activePeerId, "small")}<span><h1>${escapeHtml(state.activeTitle)}</h1><p>история без изменения статуса</p></span></div><button class="secondary-button compact" data-action="refresh">Обновить</button></header>`;
}

function messageView() {
  return `${topbar()}${readerHeader()}<div class="read-only-banner"><span>◌</span><span>Статус прочтения не меняется. Отправка сообщений доступна отдельно.</span></div><section class="message-list">${state.messages.length ? [...state.messages].reverse().map(messageHtml).join("") : `<div class="empty-note">В этой истории пока нет сообщений.</div>`}</section>${state.hasMore ? `<button class="secondary-button full" data-action="more">Загрузить ещё</button>` : ""}<form id="message-form" class="composer"><textarea id="message-input" rows="1" maxlength="4096" placeholder="Написать сообщение…"></textarea><button class="primary-button send-button" type="submit" aria-label="Отправить">↑</button></form>${state.error ? `<p class="error-note">${escapeHtml(state.error)}</p>` : ""}`;
}

function messageHtml(message) {
  const outgoing = message.out === 1;
  return `<article class="message ${outgoing ? "outgoing" : ""}"><div class="message-bubble">${message.text ? `<p class="message-text">${linkify(message.text)}</p>` : ""}${renderAttachments(message.attachments || [])}<footer>${formatDate(message.date)}${message.edited ? " · изменено" : ""}</footer></div></article>`;
}

function linkify(text) {
  const escaped = escapeHtml(text);
  return escaped.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>').replace(/\n/g, "<br />");
}

function attachmentSummary(message) { return (message.attachments || []).map((attachment) => attachment.type).join(", "); }
function renderAttachments(attachments) { return attachments.map(renderAttachment).join(""); }

function renderAttachment(attachment) {
  const type = attachment.type;
  const item = attachment[type] || {};
  if (type === "photo") {
    const source = [...(item.sizes || [])].sort((a, b) => (b.width * b.height) - (a.width * a.height))[0];
    return source ? `<a class="attachment photo-attachment" href="${safeUrl(source.url)}" target="_blank" rel="noopener noreferrer"><img src="${safeUrl(source.url)}" alt="Фото" loading="lazy" /><span>Открыть фото ↗</span></a>` : "";
  }
  if (type === "video") return `<a class="attachment media-card" href="${safeUrl(item.player || `https://vk.com/video${item.owner_id}_${item.id}`)}" target="_blank" rel="noopener noreferrer"><span class="media-icon">▶</span><span><strong>${escapeHtml(item.title || "Видео VK")}</strong><small>${item.duration ? `${Math.floor(item.duration / 60)}:${String(item.duration % 60).padStart(2, "0")} · открыть в VK` : "Открыть видео в VK"}</small></span><b>↗</b></a>`;
  if (type === "audio_message") return `<div class="attachment voice-card"><span class="media-icon">◉</span><span><strong>Голосовое сообщение</strong><small>${item.duration ? `${item.duration} сек.` : "аудио"}</small></span>${item.link_ogg ? `<audio controls preload="none" src="${safeUrl(item.link_ogg)}"></audio>` : item.link_mp3 ? `<audio controls preload="none" src="${safeUrl(item.link_mp3)}"></audio>` : `<em>Ссылка недоступна</em>`}</div>`;
  if (type === "audio") return `<div class="attachment voice-card"><span class="media-icon">♫</span><span><strong>${escapeHtml(item.artist || "Аудиозапись")}</strong><small>${escapeHtml(item.title || "")}</small></span>${item.url ? `<audio controls preload="none" src="${safeUrl(item.url)}"></audio>` : ""}</div>`;
  if (type === "doc") return `<a class="attachment media-card" href="${safeUrl(item.url)}" target="_blank" rel="noopener noreferrer"><span class="media-icon">▣</span><span><strong>${escapeHtml(item.title || "Документ")}</strong><small>${escapeHtml(item.ext || "file")} · ${formatBytes(item.size)}</small></span><b>↗</b></a>`;
  if (type === "link") return `<a class="attachment media-card" href="${safeUrl(item.url)}" target="_blank" rel="noopener noreferrer"><span class="media-icon">↗</span><span><strong>${escapeHtml(item.title || item.caption || "Ссылка")}</strong><small>${escapeHtml(item.description || item.url || "Открыть ссылку")}</small></span><b>↗</b></a>`;
  if (["wall", "market", "poll", "sticker", "gift", "article", "graffiti", "story", "podcast", "call", "donut"].includes(type)) return `<div class="attachment media-card"><span class="media-icon">${type === "sticker" ? "☺" : "◈"}</span><span><strong>${escapeHtml(typeLabel(type))}</strong><small>${escapeHtml(item.text || item.title || "Вложение VK")}</small></span></div>`;
  return `<div class="attachment media-card"><span class="media-icon">◇</span><span><strong>${escapeHtml(typeLabel(type))}</strong><small>Вложение VK</small></span></div>`;
}

function typeLabel(type) { return ({ wall: "Запись со стены", market: "Товар", poll: "Опрос", sticker: "Стикер", gift: "Подарок", article: "Статья", graffiti: "Граффити", story: "История", podcast: "Подкаст", call: "Звонок", donut: "Донат" })[type] || type; }

async function connect() {
  const input = document.querySelector("#vk-token");
  state.token = input?.value.trim() || "";
  state.error = "";
  if (!state.token) { state.error = "Вставьте токен."; render(); return; }
  state.loading = true; render();
  try {
    await loadConversations();
    sessionStorage.setItem(TOKEN_KEY, state.token);
    state.connected = true;
  } catch (error) { state.error = error.message; }
  state.loading = false; render();
}

async function loadConversations() {
  const data = await vk("messages.getConversations", { count: PAGE_SIZE, extended: 1, filter: "all" });
  state.conversations = data.items || [];
  state.profiles = Object.fromEntries((data.profiles || []).map((profile) => [profile.id, profile]));
  state.groups = Object.fromEntries((data.groups || []).map((group) => [group.id, group]));
}

async function openConversation(peerId, title) {
  state.activePeerId = Number(peerId); state.activeTitle = title; state.error = ""; state.loading = true; state.messages = []; state.nextOffset = 0; render();
  try { await loadMessages(false); } catch (error) { state.error = error.message; }
  state.loading = false; render();
}
async function loadMessages(append) {
  const data = await vk("messages.getHistory", { peer_id: state.activePeerId, count: PAGE_SIZE, offset: state.nextOffset, rev: 0 });
  state.messages = append ? [...state.messages, ...(data.items || [])] : (data.items || []);
  state.nextOffset += (data.items || []).length;
  state.hasMore = state.nextOffset < (data.count || 0);
}

function render() {
  app.className = `app-shell ${state.activePeerId ? "chat-mode" : ""}`;
  if (state.loading) { app.innerHTML = `${topbar()}<section class="loading"><span class="loader"></span><p>Загружаю без изменения статуса…</p></section>`; return; }
  if (!state.token || !state.connected) app.innerHTML = loginView();
  else if (state.activePeerId !== null) app.innerHTML = messageView();
  else app.innerHTML = conversationsView();
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll("[data-peer]").forEach((button) => button.addEventListener("click", () => openConversation(button.dataset.peer, button.dataset.title)));
  document.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => handleAction(button.dataset.action)));
  const search = document.querySelector("#dialog-search");
  if (search) search.addEventListener("input", (event) => { state.query = event.target.value; render(); requestAnimationFrame(() => { const field = document.querySelector("#dialog-search"); field?.focus(); field?.setSelectionRange(state.query.length, state.query.length); }); });
  const form = document.querySelector("#message-form");
  if (form) form.addEventListener("submit", async (event) => { event.preventDefault(); await handleAction("send"); });
}

async function handleAction(action) {
  if (action === "toggle-token") { const input = document.querySelector("#vk-token"); if (input) input.type = input.type === "password" ? "text" : "password"; return; }
  if (action === "connect") { await connect(); return; }
  if (action === "logout") { sessionStorage.removeItem(TOKEN_KEY); Object.assign(state, { token: "", connected: false, conversations: [], messages: [], activePeerId: null, error: "" }); render(); return; }
  if (action === "back") { state.activePeerId = null; state.messages = []; state.error = ""; render(); return; }
  if (action === "refresh") { state.error = ""; state.loading = true; render(); try { await loadMessages(false); } catch (error) { state.error = error.message; } state.loading = false; render(); return; }
  if (action === "more") { state.loading = true; render(); try { await loadMessages(true); } catch (error) { state.error = error.message; } state.loading = false; render(); }
  if (action === "send") {
    const input = document.querySelector("#message-input");
    const message = input?.value.trim() || "";
    if (!message) return;
    state.loading = true; state.error = ""; render();
    try {
      await vk("messages.send", { peer_id: state.activePeerId, message, random_id: Date.now() });
      await loadMessages(false);
    } catch (error) { state.error = error.message; }
    state.loading = false; render();
  }
}

render();
