"use strict";

const MAX_STOCKS = 20;
const STORAGE_KEY = "stock-monitor-ios-v1";
const QUOTE_ENDPOINT = "https://qt.gtimg.cn/q=";

const DEFAULT_STOCKS = [
  { enabled: true, code: "600745", name: "*ST闻泰", targetPrice: "16.00" },
  { enabled: true, code: "588200", name: "科创芯片ETF嘉实", targetPrice: "" },
  { enabled: true, code: "688256", name: "寒武纪", targetPrice: "" },
  { enabled: true, code: "601398", name: "工商银行", targetPrice: "" },
  { enabled: true, code: "600547", name: "山东黄金", targetPrice: "" },
  { enabled: true, code: "300313", name: "*ST天山", targetPrice: "" },
  { enabled: true, code: "600028", name: "中国石化", targetPrice: "" },
  { enabled: true, code: "002387", name: "维信诺", targetPrice: "" },
];

const state = {
  stocks: [],
  quotes: new Map(),
  targetStates: new Map(),
  intervalSeconds: 3,
  view: "compact",
  running: true,
  loading: false,
  timer: null,
  toastTimer: null,
  managerDraft: [],
  cockpit: null,
  cockpitLoadIssue: null,
  cockpitExpanded: new Map(),
  cockpitEditorMode: "summary",
  cockpitEditorCode: "",
  cockpitEditorOpener: null,
};

const elements = {};

document.addEventListener("DOMContentLoaded", init);

function init() {
  cacheElements();
  loadState();
  loadCockpitStateData();
  bindEvents();
  applySavedControls();
  renderCockpitSummary();
  renderStocks();
  tickClock();
  window.setInterval(tickClock, 1000);
  restartPolling(true);
  if (state.cockpitLoadIssue) showToast(state.cockpitLoadIssue, 4200);

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

function cacheElements() {
  const ids = [
    "clock", "activeCount", "connectionStatus", "runningButton", "refreshButton",
    "manageButton", "intervalControl", "viewControl", "targetBanner",
    "targetBannerText", "dismissBanner", "stockList", "emptyState",
    "emptyAddButton", "lastUpdate", "manager", "managerCount", "managerList",
    "cancelManageButton", "saveManageButton", "addStockButton", "toast",
    "stockCardTemplate", "cockpitSummary", "editCockpitSummaryButton",
    "cockpitMarketStatus", "cockpitMainTheme", "cockpitAccountRisk",
    "cockpitPositionCount", "cockpitWatchCount", "cockpitUpdatedAt",
    "editCockpitFromManagerButton", "cockpitEditor", "cockpitEditorTitle",
    "cockpitEditorContext", "cockpitEditorError", "cancelCockpitButton",
    "saveCockpitButton", "cockpitSummaryForm", "cockpitStockForm",
    "cockpitStockSelect",
  ];
  ids.forEach((id) => { elements[id] = document.getElementById(id); });
}

function bindEvents() {
  elements.refreshButton.addEventListener("click", () => refreshQuotes({ manual: true }));
  elements.manageButton.addEventListener("click", openManager);
  elements.emptyAddButton.addEventListener("click", openManager);
  elements.cancelManageButton.addEventListener("click", closeManager);
  elements.saveManageButton.addEventListener("click", saveManager);
  elements.addStockButton.addEventListener("click", addStockRow);
  elements.dismissBanner.addEventListener("click", () => { elements.targetBanner.hidden = true; });
  elements.runningButton.addEventListener("click", toggleRunning);
  elements.manager.querySelector("[data-close-manager]").addEventListener("click", closeManager);
  elements.editCockpitSummaryButton.addEventListener("click", (event) => {
    openCockpitSummaryEditor(event.currentTarget);
  });
  elements.editCockpitFromManagerButton.addEventListener("click", (event) => {
    openStockCockpitEditor("", event.currentTarget);
  });
  elements.cancelCockpitButton.addEventListener("click", closeCockpitEditor);
  elements.saveCockpitButton.addEventListener("click", saveCockpitEditor);
  elements.cockpitEditor.querySelector("[data-close-cockpit-editor]")
    .addEventListener("click", closeCockpitEditor);
  elements.cockpitStockSelect.addEventListener("change", () => {
    fillStockCockpitForm(elements.cockpitStockSelect.value);
  });
  elements.stockList.addEventListener("click", handleStockCockpitAction);
  [elements.cockpitSummaryForm, elements.cockpitStockForm].forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      saveCockpitEditor();
    });
  });

  elements.intervalControl.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-interval]");
    if (!button) return;
    state.intervalSeconds = Number(button.dataset.interval);
    setPressed(elements.intervalControl, button);
    saveState();
    restartPolling(false);
  });

  elements.viewControl.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    state.view = button.dataset.view;
    setPressed(elements.viewControl, button);
    document.body.dataset.view = state.view;
    saveState();
    renderStocks();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearPolling();
      return;
    }
    if (state.running) restartPolling(true);
  });

  window.addEventListener("online", () => {
    if (state.running) restartPolling(true);
  });

  window.addEventListener("offline", () => {
    setConnection("error", "网络已断开");
  });
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && Array.isArray(saved.stocks)) {
      state.stocks = saved.stocks.slice(0, MAX_STOCKS).map(sanitizeStock);
      state.intervalSeconds = [1, 3, 5].includes(Number(saved.intervalSeconds))
        ? Number(saved.intervalSeconds)
        : 3;
      state.view = saved.view === "detail" ? "detail" : "compact";
      state.running = saved.running !== false;
      return;
    }
  } catch (_) {
    // Invalid local settings fall back to the bundled watchlist.
  }
  state.stocks = DEFAULT_STOCKS.map((stock) => ({ ...stock, id: makeId() }));
}

function saveState() {
  const payload = {
    stocks: state.stocks.map(({ id, enabled, code, name, targetPrice }) => ({
      id, enabled, code, name, targetPrice,
    })),
    intervalSeconds: state.intervalSeconds,
    view: state.view,
    running: state.running,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function sanitizeStock(stock) {
  return {
    id: String(stock.id || makeId()),
    enabled: stock.enabled !== false,
    code: String(stock.code || "").replace(/\D/g, "").slice(0, 6),
    name: String(stock.name || "").trim().slice(0, 20),
    targetPrice: sanitizeTarget(stock.targetPrice),
  };
}

function sanitizeTarget(value) {
  const text = String(value ?? "").replace(/,/g, "").trim();
  if (!text) return "";
  const number = Number(text);
  return Number.isFinite(number) && number >= 0 ? text.slice(0, 12) : "";
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `stock-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function applySavedControls() {
  const intervalButton = elements.intervalControl.querySelector(`[data-interval="${state.intervalSeconds}"]`);
  const viewButton = elements.viewControl.querySelector(`[data-view="${state.view}"]`);
  if (intervalButton) setPressed(elements.intervalControl, intervalButton);
  if (viewButton) setPressed(elements.viewControl, viewButton);
  document.body.dataset.view = state.view;
  elements.runningButton.textContent = state.running ? "暂停" : "继续";
}

function setPressed(container, activeButton) {
  container.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", button === activeButton ? "true" : "false");
  });
}

function tickClock() {
  const now = new Date();
  elements.clock.textContent = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
}

function two(value) {
  return String(value).padStart(2, "0");
}

function activeStocks() {
  return state.stocks.filter((stock) => stock.enabled && /^\d{6}$/.test(stock.code));
}

function renderStocks() {
  const active = activeStocks();
  elements.activeCount.textContent = `监控 ${active.length}/${MAX_STOCKS}`;
  elements.stockList.replaceChildren();
  elements.emptyState.hidden = active.length > 0;
  elements.stockList.hidden = active.length === 0;

  active.forEach((stock) => {
    const quote = state.quotes.get(normalizeCode(stock.code));
    elements.stockList.append(createStockCard(stock, quote));
  });
  elements.stockList.setAttribute("aria-busy", state.loading ? "true" : "false");
}

function createStockCard(stock, quote) {
  const card = elements.stockCardTemplate.content.firstElementChild.cloneNode(true);
  const set = (key, value) => {
    const target = card.querySelector(`[data-field="${key}"]`);
    if (target) target.textContent = value;
  };

  const trend = quote ? trendFrom(quote.changePercent, quote.changeAmount) : "flat";
  const targetReached = quote ? isTargetReached(quote, stock.targetPrice) : false;
  const volumeAlert = quote ? numberValue(quote.volumeRatio) >= 3 : false;
  const smartAlert = quote ? isSmartAlert(quote) : false;

  card.dataset.stockId = stock.id;
  card.dataset.stockCode = stock.code;
  card.classList.toggle("is-target-alert", targetReached);
  card.classList.toggle("is-smart-alert", smartAlert);
  set("name", stock.name || quote?.name || "待获取名称");
  set("code", stock.code);
  set("updatedAt", quote ? `行情 ${formatQuoteTime(quote.updatedAt)}` : "行情 --");

  const targetWrap = card.querySelector('[data-field="targetWrap"]');
  targetWrap.hidden = !stock.targetPrice;
  set("targetPrice", formatPrice(stock.targetPrice));
  set("currentPrice", formatPrice(quote?.currentPrice));
  set("arrow", trend === "rise" ? "▲" : trend === "fall" ? "▼" : "");
  set("changePercent", formatPercent(quote?.changePercent));
  set("changeAmount", formatSigned(quote?.changeAmount));

  ["latest-price", "movement"].forEach((className) => {
    const element = card.querySelector(`.${className}`);
    element.classList.remove("trend-rise", "trend-fall", "trend-flat");
    element.classList.add(`trend-${trend}`);
  });

  set("previousClose", formatPrice(quote?.previousClose));
  set("openPrice", formatPrice(quote?.openPrice));
  set("highPrice", formatPrice(quote?.highPrice));
  set("lowPrice", formatPrice(quote?.lowPrice));
  set("amount", formatAmountYi(quote?.amount));
  set("volume", formatInteger(quote?.volume));
  set("turnoverRate", formatPercent(quote?.turnoverRate));
  set("commissionRatio", formatPercent(quote?.commissionRatio));
  set("commissionDiff", formatInteger(quote?.commissionDiff));
  set("volumeRatio", formatDecimal(quote?.volumeRatio));

  card.querySelectorAll("[data-alert-field]").forEach((cell) => {
    cell.classList.toggle("is-volume-alert", volumeAlert && !smartAlert);
  });
  renderStockCockpit(card, stock, quote, set);

  return card;
}

function normalizeCode(code) {
  const digits = String(code || "").replace(/\D/g, "").slice(0, 6);
  if (/^[659]/.test(digits)) return `sh${digits}`;
  if (/^[023]/.test(digits)) return `sz${digits}`;
  if (/^[48]/.test(digits)) return `bj${digits}`;
  return `sh${digits}`;
}

async function refreshQuotes({ manual = false } = {}) {
  if (state.loading) return;
  const stocks = activeStocks();
  if (!stocks.length) {
    setConnection("idle", "等待添加股票");
    return;
  }

  state.loading = true;
  elements.stockList.setAttribute("aria-busy", "true");
  elements.refreshButton.querySelector(".refresh-glyph").classList.add("is-spinning");
  setConnection("loading", "正在更新");

  const symbols = stocks.map((stock) => normalizeCode(stock.code));
  const previousTargets = new Map(state.targetStates);
  try {
    const response = await fetch(`${QUOTE_ENDPOINT}${symbols.join(",")}?_=${Date.now()}`, {
      cache: "no-store",
      mode: "cors",
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const payload = await decodeQuoteResponse(response);
    const quotes = parseQuotes(payload);
    if (!quotes.size) throw new Error("行情内容为空");

    quotes.forEach((quote, symbol) => state.quotes.set(symbol, quote));
    fillMissingNames();
    renderStocks();
    showNewTargetAlerts(previousTargets);
    const now = new Date();
    elements.lastUpdate.textContent = `最近更新 ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
    setConnection("live", `已更新 ${quotes.size} 只`);
    if (manual) showToast(`已更新 ${quotes.size} 只股票`);
  } catch (error) {
    setConnection("error", "更新失败");
    if (manual || !state.quotes.size) showToast("行情获取失败，请检查网络后重试");
    console.error(error);
  } finally {
    state.loading = false;
    elements.stockList.setAttribute("aria-busy", "false");
    elements.refreshButton.querySelector(".refresh-glyph").classList.remove("is-spinning");
  }
}

async function decodeQuoteResponse(response) {
  const buffer = await response.arrayBuffer();
  try {
    return new TextDecoder("gbk").decode(buffer);
  } catch (_) {
    return new TextDecoder("utf-8").decode(buffer);
  }
}

function parseQuotes(payload) {
  const quotes = new Map();
  const pattern = /v_([a-z0-9]+)="([^"]*)";/gi;
  let match;
  while ((match = pattern.exec(payload)) !== null) {
    const symbol = match[1].toLowerCase();
    const fields = match[2].split("~");
    if (fields.length < 33) continue;
    quotes.set(symbol, {
      symbol,
      name: field(fields, 1, field(fields, 2, symbol)),
      code: field(fields, 2, symbol.slice(2)),
      currentPrice: field(fields, 3),
      previousClose: field(fields, 4),
      openPrice: field(fields, 5),
      volume: field(fields, 6),
      updatedAt: field(fields, 30),
      changeAmount: field(fields, 31),
      changePercent: field(fields, 32),
      highPrice: field(fields, 33),
      lowPrice: field(fields, 34),
      amount: field(fields, 37),
      turnoverRate: field(fields, 38),
      volumeRatio: field(fields, 43),
      commissionRatio: field(fields, 49),
      commissionDiff: field(fields, 50),
    });
  }
  return quotes;
}

function field(fields, index, fallback = "-") {
  return index < fields.length && fields[index] ? fields[index] : fallback;
}

function fillMissingNames() {
  let changed = false;
  state.stocks.forEach((stock) => {
    if (stock.name) return;
    const quote = state.quotes.get(normalizeCode(stock.code));
    if (quote?.name) {
      stock.name = quote.name;
      changed = true;
    }
  });
  if (changed) saveState();
}

function showNewTargetAlerts(previousTargets) {
  const triggered = [];
  activeStocks().forEach((stock) => {
    if (!stock.targetPrice) return;
    const symbol = normalizeCode(stock.code);
    const quote = state.quotes.get(symbol);
    const reached = quote ? isTargetReached(quote, stock.targetPrice) : false;
    const wasReached = previousTargets.get(symbol) === true;
    state.targetStates.set(symbol, reached);
    if (reached && !wasReached) triggered.push(stock.name || quote?.name || stock.code);
  });

  if (!triggered.length) return;
  const visible = triggered.slice(0, 3).join("、");
  const suffix = triggered.length > 3 ? `等${triggered.length}只` : "";
  elements.targetBannerText.textContent = `${visible}${suffix} 已达到目标价`;
  elements.targetBanner.hidden = false;
  showToast(`${visible}${suffix} 已达到目标价`, 4500);
}

function isTargetReached(quote, targetValue) {
  const target = numberValue(targetValue);
  const current = numberValue(quote.currentPrice);
  if (target === null || current === null) return false;
  const previousClose = numberValue(quote.previousClose) ?? current;
  return target >= previousClose ? current >= target : current <= target;
}

function isSmartAlert(quote) {
  const change = numberValue(quote.changePercent);
  const commission = numberValue(quote.commissionRatio);
  return (change !== null && Math.abs(change) >= 5)
    || (commission !== null && Math.abs(commission) >= 50);
}

function trendFrom(percentValue, amountValue) {
  const number = numberValue(percentValue) ?? numberValue(amountValue);
  if (number === null || number === 0) return "flat";
  return number > 0 ? "rise" : "fall";
}

function numberValue(value) {
  if (value === null || value === undefined) return null;
  const cleaned = String(value).trim().replace(/[,，]/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "--") return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

function formatPrice(value) {
  const number = numberValue(value);
  return number === null ? "--" : number.toFixed(2);
}

function formatSigned(value) {
  const number = numberValue(value);
  if (number === null) return "--";
  if (number === 0) return "-";
  return `${number > 0 ? "+" : ""}${number.toFixed(2)}`;
}

function formatPercent(value) {
  const number = numberValue(value);
  if (number === null) return "--";
  if (number === 0) return "-";
  return `${number > 0 ? "+" : ""}${number.toFixed(2)}%`;
}

function formatDecimal(value) {
  const number = numberValue(value);
  return number === null ? "--" : number.toFixed(2);
}

function formatInteger(value) {
  const number = numberValue(value);
  return number === null ? "--" : Math.round(number).toLocaleString("zh-CN");
}

function formatAmountYi(value) {
  const number = numberValue(value);
  return number === null ? "--" : (number / 10000).toFixed(2);
}

function formatQuoteTime(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length >= 14) return `${digits.slice(8, 10)}:${digits.slice(10, 12)}:${digits.slice(12, 14)}`;
  if (digits.length >= 6) return `${digits.slice(-6, -4)}:${digits.slice(-4, -2)}:${digits.slice(-2)}`;
  return value && value !== "-" ? value : "--";
}

function setConnection(kind, text) {
  elements.connectionStatus.dataset.state = kind;
  elements.connectionStatus.textContent = text;
}

function restartPolling(immediate) {
  clearPolling();
  if (!state.running || document.hidden) {
    setConnection("idle", "监控已暂停");
    return;
  }
  if (immediate) refreshQuotes();
  state.timer = window.setInterval(() => refreshQuotes(), state.intervalSeconds * 1000);
}

function clearPolling() {
  if (state.timer) window.clearInterval(state.timer);
  state.timer = null;
}

function toggleRunning() {
  state.running = !state.running;
  elements.runningButton.textContent = state.running ? "暂停" : "继续";
  saveState();
  restartPolling(state.running);
}

function openManager() {
  state.managerDraft = state.stocks.map((stock) => ({ ...stock }));
  renderManager();
  elements.manager.hidden = false;
  document.body.classList.add("modal-open");
  elements.cancelManageButton.focus();
}

function closeManager() {
  elements.manager.hidden = true;
  document.body.classList.remove("modal-open");
  elements.manageButton.focus();
}

function renderManager() {
  elements.managerList.replaceChildren();
  state.managerDraft.forEach((stock, index) => {
    elements.managerList.append(createManagerRow(stock, index));
  });
  elements.managerCount.textContent = `${state.managerDraft.length}/${MAX_STOCKS}`;
  elements.addStockButton.disabled = state.managerDraft.length >= MAX_STOCKS;
  elements.addStockButton.style.opacity = elements.addStockButton.disabled ? "0.45" : "1";
}

function createManagerRow(stock, index) {
  const row = document.createElement("div");
  row.className = "manage-row";
  row.dataset.id = stock.id;

  const handle = document.createElement("button");
  handle.className = "drag-handle";
  handle.type = "button";
  handle.setAttribute("aria-label", `拖动调整第${index + 1}只股票顺序`);
  handle.textContent = "⠿";
  bindDragHandle(handle, row);

  const switchLabel = document.createElement("label");
  switchLabel.className = "switch";
  switchLabel.title = "启用";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = stock.enabled;
  checkbox.setAttribute("aria-label", `启用第${index + 1}只股票`);
  checkbox.addEventListener("change", () => { stock.enabled = checkbox.checked; });
  const switchVisual = document.createElement("span");
  switchVisual.setAttribute("aria-hidden", "true");
  switchLabel.append(checkbox, switchVisual);

  const code = makeInput("text", stock.code, "code", "600519", 6);
  code.inputMode = "numeric";
  const name = makeInput("text", stock.name, "name", "股票名称", 20);
  const target = makeInput("number", stock.targetPrice, "targetPrice", "目标价", 12);
  target.inputMode = "decimal";
  target.step = "0.01";
  target.min = "0";

  [code, name, target].forEach((input) => {
    input.addEventListener("input", () => {
      if (input.dataset.key === "code") {
        input.value = input.value.replace(/\D/g, "").slice(0, 6);
      }
      stock[input.dataset.key] = input.value;
    });
  });

  const remove = document.createElement("button");
  remove.className = "delete-row";
  remove.type = "button";
  remove.setAttribute("aria-label", `删除${stock.name || stock.code || `第${index + 1}行`}`);
  remove.textContent = "×";
  remove.addEventListener("click", () => {
    syncDraftOrderFromDom();
    state.managerDraft = state.managerDraft.filter((item) => item.id !== stock.id);
    renderManager();
  });

  row.append(handle, switchLabel, code, name, target, remove);
  return row;
}

function makeInput(type, value, key, placeholder, maxLength) {
  const input = document.createElement("input");
  input.type = type;
  input.value = value || "";
  input.dataset.key = key;
  input.placeholder = placeholder;
  input.maxLength = maxLength;
  input.autocomplete = "off";
  input.setAttribute("aria-label", placeholder);
  return input;
}

function addStockRow() {
  syncDraftOrderFromDom();
  if (state.managerDraft.length >= MAX_STOCKS) {
    showToast("最多只能添加20只股票");
    return;
  }
  state.managerDraft.push({
    id: makeId(), enabled: true, code: "", name: "", targetPrice: "",
  });
  renderManager();
  const lastRow = elements.managerList.lastElementChild;
  lastRow?.scrollIntoView({ behavior: "smooth", block: "center" });
  lastRow?.querySelector('input[data-key="code"]')?.focus();
}

function saveManager() {
  syncDraftOrderFromDom();
  const seenCodes = new Set();
  const cleaned = [];
  let invalidCode = false;
  let duplicateCode = false;

  state.managerDraft.forEach((draft) => {
    if (!draft.enabled) return;
    const stock = sanitizeStock(draft);
    if (!stock.code && !stock.name && !stock.targetPrice) return;
    if (!/^\d{6}$/.test(stock.code)) {
      invalidCode = true;
      return;
    }
    if (seenCodes.has(stock.code)) {
      duplicateCode = true;
      return;
    }
    seenCodes.add(stock.code);
    cleaned.push(stock);
  });

  if (invalidCode) {
    showToast("股票编号需要填写6位数字");
    return;
  }
  if (duplicateCode) {
    showToast("同一股票编号不能重复添加");
    return;
  }

  state.stocks = cleaned.slice(0, MAX_STOCKS);
  state.quotes.clear();
  state.targetStates.clear();
  saveState();
  closeManager();
  renderStocks();
  restartPolling(true);
  showToast("股票列表已保存");
}

function syncDraftOrderFromDom() {
  const byId = new Map(state.managerDraft.map((stock) => [stock.id, stock]));
  const ordered = [...elements.managerList.querySelectorAll(".manage-row")]
    .map((row) => byId.get(row.dataset.id))
    .filter(Boolean);
  if (ordered.length) state.managerDraft = ordered;
}

function bindDragHandle(handle, row) {
  let pointerId = null;

  const finish = () => {
    if (pointerId === null) return;
    row.classList.remove("is-dragging");
    try { handle.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    syncDraftOrderFromDom();
  };

  handle.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    pointerId = event.pointerId;
    handle.setPointerCapture(pointerId);
    row.classList.add("is-dragging");
    event.preventDefault();
  });

  handle.addEventListener("pointermove", (event) => {
    if (pointerId !== event.pointerId) return;
    const candidate = document.elementFromPoint(event.clientX, event.clientY)?.closest(".manage-row");
    if (!candidate || candidate === row || candidate.parentElement !== elements.managerList) return;
    const rect = candidate.getBoundingClientRect();
    const before = event.clientY < rect.top + rect.height / 2;
    elements.managerList.insertBefore(row, before ? candidate : candidate.nextSibling);
    const panel = elements.managerList.getBoundingClientRect();
    if (event.clientY < panel.top + 55) elements.managerList.scrollTop -= 12;
    if (event.clientY > panel.bottom - 55) elements.managerList.scrollTop += 12;
  });

  handle.addEventListener("pointerup", finish);
  handle.addEventListener("pointercancel", finish);
}

function cockpitApi() {
  return window.StockCockpit || null;
}

function emptyCockpitState() {
  return {
    schemaVersion: 1,
    summary: {
      marketStatus: "",
      mainTheme: "",
      accountRisk: "",
      positionCount: null,
      watchCount: null,
      updatedAt: "",
    },
    stocksByCode: {},
  };
}

function loadCockpitStateData() {
  const api = cockpitApi();
  if (!api) {
    state.cockpit = emptyCockpitState();
    state.cockpitLoadIssue = "驾驶舱模块未加载，行情监控仍可继续使用。";
    console.warn(state.cockpitLoadIssue);
    return;
  }

  const loaded = api.loadState();
  state.cockpit = loaded.state;
  state.cockpitLoadIssue = loaded.issue;
  if (loaded.issue) console.warn(loaded.issue, loaded.error || "");
}

function renderCockpitSummary() {
  const summary = state.cockpit?.summary || emptyCockpitState().summary;
  elements.cockpitMarketStatus.textContent = displayCockpitText(summary.marketStatus);
  elements.cockpitMainTheme.textContent = displayCockpitText(summary.mainTheme);
  elements.cockpitAccountRisk.textContent = displayCockpitText(summary.accountRisk);
  elements.cockpitPositionCount.textContent = formatCockpitCount(summary.positionCount);
  elements.cockpitWatchCount.textContent = formatCockpitCount(summary.watchCount);
  elements.cockpitUpdatedAt.textContent = formatCockpitDateTime(summary.updatedAt);
}

function renderStockCockpit(card, stock, quote, set) {
  const api = cockpitApi();
  const record = api
    ? api.getStockRecord(state.cockpit, stock.code)
    : {};
  const calculated = api
    ? api.calculatePosition(record, quote?.currentPrice)
    : { marketValue: null, profitAmount: null, profitPercent: null, t1Notice: "" };

  set("cockpitHeadline", stockCockpitHeadline(record));
  set("marketValue", formatCockpitMoney(calculated.marketValue));
  set("profitAmount", formatCockpitMoney(calculated.profitAmount, true));
  set("profitPercent", formatCockpitRatio(calculated.profitPercent));
  set("positionQty", formatCockpitCount(record.positionQty));
  set("sellableQty", formatCockpitCount(record.sellableQty));
  set("costPrice", formatPrice(record.costPrice));
  set("buyDate", displayCockpitText(record.buyDate));
  set("cockpitStatus", displayCockpitText(record.status));
  set("cockpitRole", displayCockpitText(record.role));
  set("riskNote", displayCockpitText(record.riskNote));
  set("currentAction", displayCockpitText(record.currentAction));
  set("pendingValidation", displayCockpitText(record.pendingValidation));
  set("userNote", displayCockpitText(record.userNote));

  setCockpitTrend(card.querySelector('[data-field="profitAmount"]'), calculated.profitAmount);
  setCockpitTrend(card.querySelector('[data-field="profitPercent"]'), calculated.profitPercent);

  const notice = card.querySelector('[data-field="t1Notice"]');
  notice.textContent = calculated.t1Notice;
  notice.hidden = !calculated.t1Notice;

  const toggle = card.querySelector('[data-action="toggle-cockpit"]');
  const body = card.querySelector('[data-field="cockpitBody"]');
  const regionId = `cockpit-${String(stock.id).replace(/[^a-z0-9_-]/gi, "")}`;
  body.id = regionId;
  toggle.setAttribute("aria-controls", regionId);
  const savedExpansion = state.cockpitExpanded.get(stock.code);
  setCockpitExpanded(card, savedExpansion ?? state.view === "detail");
}

function stockCockpitHeadline(record) {
  const parts = [];
  if (record?.positionQty !== null && record?.positionQty !== undefined) {
    parts.push(`持仓 ${formatCockpitCount(record.positionQty)}`);
  }
  if (record?.status) parts.push(record.status);
  if (!parts.length && record?.role) parts.push(record.role);
  return parts.length ? parts.slice(0, 2).join(" · ") : "未录入";
}

function setCockpitExpanded(card, expanded) {
  const toggle = card.querySelector('[data-action="toggle-cockpit"]');
  const body = card.querySelector('[data-field="cockpitBody"]');
  toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
  body.hidden = !expanded;
  card.querySelector('[data-field="cockpitSection"]')?.classList.toggle("is-expanded", expanded);
}

function handleStockCockpitAction(event) {
  const action = event.target.closest("[data-action]");
  if (!action) return;
  const card = action.closest(".stock-card");
  if (!card) return;
  const code = card.dataset.stockCode;

  if (action.dataset.action === "toggle-cockpit") {
    const expanded = action.getAttribute("aria-expanded") !== "true";
    state.cockpitExpanded.set(code, expanded);
    setCockpitExpanded(card, expanded);
    return;
  }
  if (action.dataset.action === "edit-stock-cockpit") {
    openStockCockpitEditor(code, action);
  }
}

function openCockpitSummaryEditor(opener) {
  if (!cockpitApi()) {
    showToast("驾驶舱暂时不可用，行情监控不受影响");
    return;
  }
  state.cockpitEditorMode = "summary";
  state.cockpitEditorCode = "";
  state.cockpitEditorOpener = opener || null;
  clearCockpitEditorErrors();
  elements.cockpitEditorTitle.textContent = "编辑驾驶舱";
  elements.cockpitEditorContext.textContent = "市场与账户摘要";
  elements.cockpitSummaryForm.hidden = false;
  elements.cockpitStockForm.hidden = true;
  setCockpitFormValues(elements.cockpitSummaryForm, state.cockpit.summary);
  showCockpitEditor(elements.cockpitSummaryForm);
}

function openStockCockpitEditor(code, opener) {
  const api = cockpitApi();
  if (!api) {
    showToast("驾驶舱暂时不可用，行情监控不受影响");
    return;
  }
  const stocks = state.stocks.filter((stock) => /^\d{6}$/.test(stock.code));
  if (!stocks.length) {
    showToast("请先添加股票");
    return;
  }

  state.cockpitEditorMode = "stock";
  state.cockpitEditorOpener = opener || null;
  clearCockpitEditorErrors();
  elements.cockpitEditorTitle.textContent = "编辑个股记录";
  elements.cockpitEditorContext.textContent = "账户与人工判断";
  elements.cockpitSummaryForm.hidden = true;
  elements.cockpitStockForm.hidden = false;
  elements.cockpitStockSelect.replaceChildren();
  stocks.forEach((stock) => {
    const option = document.createElement("option");
    option.value = stock.code;
    option.textContent = `${stock.name || "未命名"} · ${stock.code}`;
    elements.cockpitStockSelect.append(option);
  });

  const selectedCode = stocks.some((stock) => stock.code === code) ? code : stocks[0].code;
  elements.cockpitStockSelect.value = selectedCode;
  fillStockCockpitForm(selectedCode);
  showCockpitEditor(elements.cockpitStockForm);
}

function showCockpitEditor(activeForm) {
  elements.cockpitEditor.hidden = false;
  document.body.classList.add("modal-open");
  window.setTimeout(() => {
    activeForm.querySelector("input:not([type='hidden']), select, textarea")?.focus();
  }, 0);
}

function closeCockpitEditor() {
  elements.cockpitEditor.hidden = true;
  clearCockpitEditorErrors();
  if (elements.manager.hidden) document.body.classList.remove("modal-open");
  const opener = state.cockpitEditorOpener;
  state.cockpitEditorOpener = null;
  if (opener?.isConnected) opener.focus();
}

function fillStockCockpitForm(code) {
  const api = cockpitApi();
  if (!api) return;
  state.cockpitEditorCode = code;
  const record = api.getStockRecord(state.cockpit, code);
  setCockpitFormValues(elements.cockpitStockForm, record);
  elements.cockpitStockSelect.value = code;
  clearCockpitEditorErrors();
}

function setCockpitFormValues(form, values) {
  form.querySelectorAll("[data-cockpit-input]").forEach((control) => {
    const key = control.dataset.cockpitInput;
    if (key === "stockCode") return;
    const value = values?.[key];
    control.value = value === null || value === undefined ? "" : String(value);
  });
}

function readCockpitForm(form) {
  const values = {};
  form.querySelectorAll("[data-cockpit-input]").forEach((control) => {
    const key = control.dataset.cockpitInput;
    if (key !== "stockCode") values[key] = control.value;
  });
  return values;
}

function cloneCockpitState() {
  return JSON.parse(JSON.stringify(state.cockpit || emptyCockpitState()));
}

function saveCockpitEditor() {
  const api = cockpitApi();
  if (!api) return;
  clearCockpitEditorErrors();

  let legacyBefore;
  try {
    legacyBefore = localStorage.getItem(STORAGE_KEY);
  } catch (_) {
    showCockpitEditorError("无法核对原监控设置，本次未保存。");
    return;
  }

  const nextState = cloneCockpitState();
  let validation;
  if (state.cockpitEditorMode === "summary") {
    validation = api.validateSummary(readCockpitForm(elements.cockpitSummaryForm));
    if (!validation.valid) {
      showCockpitFieldErrors(elements.cockpitSummaryForm, validation.errors);
      return;
    }
    nextState.summary = validation.value;
  } else {
    const code = api.normalizeCode(state.cockpitEditorCode);
    if (!code) {
      showCockpitEditorError("请选择有效股票。");
      return;
    }
    const existing = api.getStockRecord(state.cockpit, code);
    validation = api.validateStock({ ...existing, ...readCockpitForm(elements.cockpitStockForm) });
    if (!validation.valid) {
      showCockpitFieldErrors(elements.cockpitStockForm, validation.errors);
      return;
    }
    nextState.stocksByCode[code] = validation.value;
  }

  let saved;
  try {
    saved = api.saveState(nextState);
  } catch (error) {
    console.warn("驾驶舱保存失败", error);
    showCockpitEditorError("驾驶舱保存失败，请检查浏览器存储后重试。");
    return;
  }

  let legacyAfter;
  try {
    legacyAfter = localStorage.getItem(STORAGE_KEY);
  } catch (_) {
    showCockpitEditorError("无法复核原监控设置，编辑器保持打开。");
    return;
  }
  if (legacyAfter !== legacyBefore) {
    console.error("驾驶舱保存期间原监控设置发生变化");
    showCockpitEditorError("原监控设置发生变化，编辑器保持打开。");
    return;
  }

  state.cockpit = saved;
  renderCockpitSummary();
  renderStocks();
  closeCockpitEditor();
  showToast("驾驶舱记录已保存");
}

function clearCockpitEditorErrors() {
  elements.cockpitEditorError.hidden = true;
  elements.cockpitEditorError.textContent = "";
  elements.cockpitEditor.querySelectorAll(".field-error").forEach((error) => error.remove());
  elements.cockpitEditor.querySelectorAll("[aria-invalid='true']").forEach((control) => {
    control.removeAttribute("aria-invalid");
  });
}

function showCockpitEditorError(message) {
  elements.cockpitEditorError.textContent = message;
  elements.cockpitEditorError.hidden = false;
}

function showCockpitFieldErrors(form, errors) {
  const entries = Object.entries(errors);
  entries.forEach(([field, message]) => {
    const wrapper = form.querySelector(`[data-field-wrap="${field}"]`);
    const control = wrapper?.querySelector("[data-cockpit-input]");
    if (!wrapper || !control) return;
    control.setAttribute("aria-invalid", "true");
    const error = document.createElement("small");
    error.className = "field-error";
    error.textContent = message;
    wrapper.append(error);
  });
  showCockpitEditorError(entries[0]?.[1] || "请检查填写内容。");
  form.querySelector("[aria-invalid='true']")?.focus();
}

function displayCockpitText(value) {
  const text = String(value ?? "").trim();
  return text || "--";
}

function formatCockpitCount(value) {
  const number = numberValue(value);
  return number === null ? "--" : Math.round(number).toLocaleString("zh-CN");
}

function formatCockpitMoney(value, signed = false) {
  const number = numberValue(value);
  if (number === null) return "--";
  const normalized = Math.abs(number) < 0.005 ? 0 : number;
  const formatted = Math.abs(normalized).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (!signed || normalized === 0) return normalized < 0 ? `-${formatted}` : formatted;
  return `${normalized > 0 ? "+" : "-"}${formatted}`;
}

function formatCockpitRatio(value) {
  const number = numberValue(value);
  if (number === null) return "--";
  const normalized = Math.abs(number) < 0.005 ? 0 : number;
  if (normalized === 0) return "0.00%";
  return `${normalized > 0 ? "+" : ""}${normalized.toFixed(2)}%`;
}

function formatCockpitDateTime(value) {
  const text = String(value ?? "").trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return "--";
  const seconds = match[6] ? `:${match[6]}` : "";
  return `${match[1]}年${Number(match[2])}月${Number(match[3])}日 ${match[4]}:${match[5]}${seconds}`;
}

function setCockpitTrend(element, value) {
  if (!element) return;
  const number = numberValue(value);
  const trend = number === null || number === 0 ? "flat" : number > 0 ? "rise" : "fall";
  element.classList.remove("trend-rise", "trend-fall", "trend-flat");
  element.classList.add(`trend-${trend}`);
}

function showToast(message, duration = 2600) {
  window.clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  state.toastTimer = window.setTimeout(() => {
    elements.toast.hidden = true;
  }, duration);
}
