"use strict";

(function installStockCockpit(global) {
  const STORAGE_KEY = "stock-monitor-cockpit-v1";
  const SCHEMA_VERSION = 1;
  const T1_NOTICE = "当日买入：A股通常执行T+1，请以该品种规则和券商可卖数量为准。";
  const LIMITS = Object.freeze({
    marketStatus: 24,
    mainTheme: 60,
    accountRisk: 120,
    status: 24,
    role: 24,
    riskNote: 300,
    currentAction: 120,
    pendingValidation: 300,
    userNote: 500,
  });

  function createSummary() {
    return {
      marketStatus: "",
      mainTheme: "",
      accountRisk: "",
      positionCount: null,
      watchCount: null,
      updatedAt: "",
    };
  }

  function createStockRecord() {
    return {
      positionQty: null,
      sellableQty: null,
      costPrice: null,
      buyDate: "",
      status: "",
      role: "",
      riskNote: "",
      currentAction: "",
      pendingValidation: "",
      userNote: "",
      updatedAt: "",
    };
  }

  function createDefaultState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      summary: createSummary(),
      stocksByCode: {},
    };
  }

  function normalizeCode(value) {
    const code = String(value ?? "").replace(/\D/g, "").slice(0, 6);
    return /^\d{6}$/.test(code) ? code : "";
  }

  function cloneDefaultState() {
    return createDefaultState();
  }

  function stringValue(value, maxLength) {
    if (value === null || value === undefined) return "";
    if (typeof value !== "string" && typeof value !== "number") return "";
    return String(value).trim().slice(0, maxLength);
  }

  function nullableNumber(value, options = {}) {
    if (value === null || value === undefined || String(value).trim() === "") return null;
    const number = Number(String(value).replace(/[,，]/g, "").trim());
    if (!Number.isFinite(number) || number < 0) return null;
    if (options.integer && !Number.isInteger(number)) return null;
    return number;
  }

  function dateValue(value) {
    const text = String(value ?? "").trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
  }

  function dateTimeValue(value) {
    const text = String(value ?? "").trim();
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(text) ? text.slice(0, 19) : "";
  }

  function normalizeSummary(input) {
    const source = input && typeof input === "object" ? input : {};
    return {
      marketStatus: stringValue(source.marketStatus, LIMITS.marketStatus),
      mainTheme: stringValue(source.mainTheme, LIMITS.mainTheme),
      accountRisk: stringValue(source.accountRisk, LIMITS.accountRisk),
      positionCount: nullableNumber(source.positionCount, { integer: true }),
      watchCount: nullableNumber(source.watchCount, { integer: true }),
      updatedAt: dateTimeValue(source.updatedAt),
    };
  }

  function normalizeStockRecord(input) {
    const source = input && typeof input === "object" ? input : {};
    return {
      positionQty: nullableNumber(source.positionQty, { integer: true }),
      sellableQty: nullableNumber(source.sellableQty, { integer: true }),
      costPrice: nullableNumber(source.costPrice),
      buyDate: dateValue(source.buyDate),
      status: stringValue(source.status, LIMITS.status),
      role: stringValue(source.role, LIMITS.role),
      riskNote: stringValue(source.riskNote, LIMITS.riskNote),
      currentAction: stringValue(source.currentAction, LIMITS.currentAction),
      pendingValidation: stringValue(source.pendingValidation, LIMITS.pendingValidation),
      userNote: stringValue(source.userNote, LIMITS.userNote),
      updatedAt: dateTimeValue(source.updatedAt),
    };
  }

  function normalizeLoadedState(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) return null;
    if (input.schemaVersion !== SCHEMA_VERSION) return null;
    if (input.summary !== undefined && (!input.summary || typeof input.summary !== "object" || Array.isArray(input.summary))) {
      return null;
    }
    if (input.stocksByCode !== undefined
      && (!input.stocksByCode || typeof input.stocksByCode !== "object" || Array.isArray(input.stocksByCode))) {
      return null;
    }

    const state = createDefaultState();
    state.summary = normalizeSummary(input.summary);
    Object.entries(input.stocksByCode || {}).forEach(([rawCode, record]) => {
      const code = normalizeCode(rawCode);
      if (code && record && typeof record === "object" && !Array.isArray(record)) {
        state.stocksByCode[code] = normalizeStockRecord(record);
      }
    });
    return state;
  }

  function loadState(storage = global.localStorage) {
    let raw;
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch (error) {
      return { state: cloneDefaultState(), issue: "驾驶舱数据暂时无法读取，已使用空白内容。", error };
    }
    if (raw === null) return { state: cloneDefaultState(), issue: null, error: null };

    try {
      const parsed = JSON.parse(raw);
      const normalized = normalizeLoadedState(parsed);
      if (!normalized) {
        return { state: cloneDefaultState(), issue: "驾驶舱数据版本或结构无法识别，已使用空白内容。", error: null };
      }
      return { state: normalized, issue: null, error: null };
    } catch (error) {
      return { state: cloneDefaultState(), issue: "驾驶舱数据格式损坏，已使用空白内容。", error };
    }
  }

  function validateText(value, field, maxLength, errors) {
    const text = String(value ?? "").trim();
    if (text.length > maxLength) errors[field] = `最多填写${maxLength}个字符`;
    return text;
  }

  function validateNullableNumber(value, field, label, errors, options = {}) {
    const text = String(value ?? "").trim();
    if (!text) return null;
    const number = Number(text.replace(/[,，]/g, ""));
    if (!Number.isFinite(number) || number < 0 || (options.integer && !Number.isInteger(number))) {
      errors[field] = options.integer ? `${label}需为非负整数` : `${label}需为非负数字`;
      return null;
    }
    return number;
  }

  function validateSummary(input) {
    const source = input && typeof input === "object" ? input : {};
    const errors = {};
    const value = {
      marketStatus: validateText(source.marketStatus, "marketStatus", LIMITS.marketStatus, errors),
      mainTheme: validateText(source.mainTheme, "mainTheme", LIMITS.mainTheme, errors),
      accountRisk: validateText(source.accountRisk, "accountRisk", LIMITS.accountRisk, errors),
      positionCount: validateNullableNumber(source.positionCount, "positionCount", "持仓数量", errors, { integer: true }),
      watchCount: validateNullableNumber(source.watchCount, "watchCount", "观察数量", errors, { integer: true }),
      updatedAt: String(source.updatedAt ?? "").trim(),
    };
    if (value.updatedAt && !dateTimeValue(value.updatedAt)) errors.updatedAt = "请选择有效的日期和时间";
    value.updatedAt = dateTimeValue(value.updatedAt);
    return { valid: Object.keys(errors).length === 0, value, errors };
  }

  function validateStock(input) {
    const source = input && typeof input === "object" ? input : {};
    const errors = {};
    const value = {
      positionQty: validateNullableNumber(source.positionQty, "positionQty", "持仓数量", errors, { integer: true }),
      sellableQty: validateNullableNumber(source.sellableQty, "sellableQty", "可卖数量", errors, { integer: true }),
      costPrice: validateNullableNumber(source.costPrice, "costPrice", "持仓成本", errors),
      buyDate: String(source.buyDate ?? "").trim(),
      status: validateText(source.status, "status", LIMITS.status, errors),
      role: validateText(source.role, "role", LIMITS.role, errors),
      riskNote: validateText(source.riskNote, "riskNote", LIMITS.riskNote, errors),
      currentAction: validateText(source.currentAction, "currentAction", LIMITS.currentAction, errors),
      pendingValidation: validateText(source.pendingValidation, "pendingValidation", LIMITS.pendingValidation, errors),
      userNote: validateText(source.userNote, "userNote", LIMITS.userNote, errors),
      updatedAt: dateTimeValue(source.updatedAt),
    };
    if (value.buyDate && !dateValue(value.buyDate)) errors.buyDate = "请选择有效的买入日期";
    value.buyDate = dateValue(value.buyDate);
    if (value.positionQty !== null && value.sellableQty !== null && value.sellableQty > value.positionQty) {
      errors.sellableQty = "可卖数量不能大于持仓数量";
    }
    return { valid: Object.keys(errors).length === 0, value, errors };
  }

  function saveState(nextState, storage = global.localStorage) {
    const normalized = normalizeLoadedState(nextState);
    if (!normalized) throw new Error("驾驶舱数据结构无效");
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  }

  function getStockRecord(cockpitState, code) {
    const normalizedCode = normalizeCode(code);
    if (!normalizedCode) return createStockRecord();
    return normalizeStockRecord(cockpitState?.stocksByCode?.[normalizedCode]);
  }

  function finiteNumber(value) {
    if (value === null || value === undefined || String(value).trim() === "") return null;
    const number = Number(String(value).replace(/[,，]/g, "").trim());
    return Number.isFinite(number) ? number : null;
  }

  function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function calculatePosition(record, currentPrice, today = localDateString()) {
    const positionQty = finiteNumber(record?.positionQty);
    const costPrice = finiteNumber(record?.costPrice);
    const price = finiteNumber(currentPrice);
    const hasPositionAndPrice = positionQty !== null && positionQty >= 0 && price !== null && price >= 0;
    let marketValue = null;
    let profitAmount = null;
    let profitPercent = null;

    if (hasPositionAndPrice) {
      marketValue = positionQty * price;
      if (positionQty === 0) {
        profitAmount = 0;
      } else if (costPrice !== null && costPrice >= 0) {
        profitAmount = positionQty * (price - costPrice);
        if (costPrice > 0) profitPercent = ((price - costPrice) / costPrice) * 100;
      }
    }

    return {
      marketValue,
      profitAmount,
      profitPercent,
      t1Notice: positionQty !== null && positionQty > 0 && record?.buyDate === today ? T1_NOTICE : "",
    };
  }

  global.StockCockpit = Object.freeze({
    STORAGE_KEY,
    SCHEMA_VERSION,
    T1_NOTICE,
    LIMITS,
    createDefaultState,
    createStockRecord,
    loadState,
    saveState,
    validateSummary,
    validateStock,
    getStockRecord,
    calculatePosition,
    localDateString,
    normalizeCode,
  });
}(window));
