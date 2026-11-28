import { DEFAULT_INCOME, INITIAL_EXPENSES, INITIAL_STATUSES } from '../data/initialData';
import { getSavedPinHash, savePinHash } from './pin';

const SCHEMA_VERSION_KEY = 'grana_schema_version';
const CURRENT_SCHEMA_VERSION = '3';

const EXPENSES_KEY = 'grana_expenses_v2';
const INCOME_CONFIG_KEY = 'grana_income_config_v2';
const THEME_PREF_KEY = 'meridian_theme_pref_v1';
const UPDATED_AT_KEY = 'grana_local_updated_at_v1';
const STATUS_PREFIX = 'status_';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function buildStatusKey(expenseId, monthKey) {
  return `${STATUS_PREFIX}${expenseId}_${monthKey}`;
}

function seedInitialStatusesIfNeeded() {
  Object.entries(INITIAL_STATUSES).forEach(([key, value]) => {
    if (localStorage.getItem(key) === null) {
      localStorage.setItem(key, value);
    }
  });
}

/**
 * Non-destructive initialization: preserves all existing local data on already-configured
 * devices, and initializes an empty structure on brand-new devices until cloud sync pulls data.
 */
export function ensureDataSchema() {
  try {
    const version = localStorage.getItem(SCHEMA_VERSION_KEY);
    if (version === CURRENT_SCHEMA_VERSION) {
      return;
    }

    if (localStorage.getItem(EXPENSES_KEY) === null) {
      localStorage.setItem(EXPENSES_KEY, JSON.stringify(INITIAL_EXPENSES));
    }
    if (localStorage.getItem(INCOME_CONFIG_KEY) === null) {
      localStorage.setItem(
        INCOME_CONFIG_KEY,
        JSON.stringify({ defaults: { ...DEFAULT_INCOME }, overrides: {} })
      );
    }
    seedInitialStatusesIfNeeded();
    localStorage.setItem(SCHEMA_VERSION_KEY, CURRENT_SCHEMA_VERSION);
  } catch {
    // Ignore storage errors
  }
}

export function getLocalUpdatedAt() {
  try {
    return localStorage.getItem(UPDATED_AT_KEY) || null;
  } catch {
    return null;
  }
}

export function touchLocalUpdatedAt(isoString) {
  const ts = isoString || new Date().toISOString();
  localStorage.setItem(UPDATED_AT_KEY, ts);
  return ts;
}

export function loadExpenses() {
  ensureDataSchema();
  try {
    const raw = localStorage.getItem(EXPENSES_KEY);
    if (!raw) {
      localStorage.setItem(EXPENSES_KEY, JSON.stringify(INITIAL_EXPENSES));
      return INITIAL_EXPENSES;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(EXPENSES_KEY, JSON.stringify(INITIAL_EXPENSES));
      return INITIAL_EXPENSES;
    }
    return parsed;
  } catch {
    return INITIAL_EXPENSES;
  }
}

export function saveExpenses(expenses, { touch = true } = {}) {
  localStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
  if (touch) touchLocalUpdatedAt();
}

export function loadIncomeConfig() {
  ensureDataSchema();
  const fallback = {
    defaults: { ...DEFAULT_INCOME },
    overrides: {},
  };

  try {
    const raw = localStorage.getItem(INCOME_CONFIG_KEY);
    if (!raw) {
      localStorage.setItem(INCOME_CONFIG_KEY, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return {
      defaults: {
        salario:
          typeof parsed?.defaults?.salario === 'number' && Number.isFinite(parsed.defaults.salario)
            ? parsed.defaults.salario
            : DEFAULT_INCOME.salario,
        extra:
          typeof parsed?.defaults?.extra === 'number' && Number.isFinite(parsed.defaults.extra)
            ? parsed.defaults.extra
            : DEFAULT_INCOME.extra,
      },
      overrides: parsed?.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {},
    };
  } catch {
    return fallback;
  }
}

export function saveIncomeConfig(config, { touch = true } = {}) {
  localStorage.setItem(INCOME_CONFIG_KEY, JSON.stringify(config));
  if (touch) touchLocalUpdatedAt();
}

export function getIncomeForMonth(config, monthKey) {
  const override = config?.overrides?.[monthKey] || {};
  return {
    salario:
      typeof override.salario === 'number' ? override.salario : config.defaults.salario,
    extra:
      typeof override.extra === 'number' ? override.extra : config.defaults.extra,
    isSalarioCustom: typeof override.salario === 'number',
    isExtraCustom: typeof override.extra === 'number',
  };
}

export function loadAllStatuses() {
  ensureDataSchema();
  const map = {};
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STATUS_PREFIX)) {
        map[key] = localStorage.getItem(key);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return map;
}

export function saveExpenseStatus(expenseId, monthKey, isPaid, { touch = true } = {}) {
  const key = buildStatusKey(expenseId, monthKey);
  const value = isPaid ? 'pago' : 'pendente';
  localStorage.setItem(key, value);
  if (touch) touchLocalUpdatedAt();
  return { key, value };
}

export function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_PREF_KEY);
    if (saved === 'system' || saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'system';
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_PREF_KEY, theme);
}

function sanitizeExpense(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 120) : null;
  const nome = typeof raw.nome === 'string' && raw.nome.trim() ? raw.nome.trim().slice(0, 160) : null;
  const valor = Number(raw.valor);
  if (!id || !nome || !Number.isFinite(valor) || valor < 0) return null;

  const tipo = raw.tipo === 'cartao' ? 'cartao' : 'fixo';
  const responsavel = raw.responsavel === 'Mãe' ? 'Mãe' : 'Igor';
  const mesInicio =
    typeof raw.mesInicio === 'string' && /^\d{4}-\d{2}$/.test(raw.mesInicio)
      ? raw.mesInicio
      : '2026-12';
  const dia =
    raw.diaVencimento != null && Number.isFinite(Number(raw.diaVencimento))
      ? Math.min(31, Math.max(1, Math.trunc(Number(raw.diaVencimento))))
      : null;

  return {
    id,
    nome,
    categoria: typeof raw.categoria === 'string' && raw.categoria.trim() ? raw.categoria.trim().slice(0, 60) : 'Outros',
    valor: Math.round(valor * 100) / 100,
    diaVencimento: dia,
    responsavel,
    tipo,
    recorrente: Boolean(raw.recorrente),
    parcelaInicial: Math.max(1, Math.trunc(Number(raw.parcelaInicial) || 1)),
    totalParcelas: Math.max(0, Math.trunc(Number(raw.totalParcelas) || 0)),
    mesInicio,
    mesesExcluidos: Array.isArray(raw.mesesExcluidos)
      ? raw.mesesExcluidos.filter((m) => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m))
      : [],
    mesFim:
      typeof raw.mesFim === 'string' && /^\d{4}-\d{2}$/.test(raw.mesFim) ? raw.mesFim : null,
  };
}

function sanitizeIncomeConfig(raw) {
  const safe = {
    defaults: { ...DEFAULT_INCOME },
    overrides: {},
  };
  if (!raw || typeof raw !== 'object') return safe;

  if (typeof raw?.defaults?.salario === 'number' && Number.isFinite(raw.defaults.salario) && raw.defaults.salario >= 0) {
    safe.defaults.salario = Math.round(raw.defaults.salario * 100) / 100;
  }
  if (typeof raw?.defaults?.extra === 'number' && Number.isFinite(raw.defaults.extra) && raw.defaults.extra >= 0) {
    safe.defaults.extra = Math.round(raw.defaults.extra * 100) / 100;
  }

  if (raw.overrides && typeof raw.overrides === 'object') {
    Object.entries(raw.overrides).forEach(([monthKey, entry]) => {
      if (FORBIDDEN_KEYS.has(monthKey) || !/^\d{4}-\d{2}$/.test(monthKey) || !entry || typeof entry !== 'object') {
        return;
      }
      const cleanEntry = {};
      if (typeof entry.salario === 'number' && Number.isFinite(entry.salario) && entry.salario >= 0) {
        cleanEntry.salario = Math.round(entry.salario * 100) / 100;
      }
      if (typeof entry.extra === 'number' && Number.isFinite(entry.extra) && entry.extra >= 0) {
        cleanEntry.extra = Math.round(entry.extra * 100) / 100;
      }
      if (Object.keys(cleanEntry).length > 0) {
        safe.overrides[monthKey] = cleanEntry;
      }
    });
  }

  return safe;
}

/**
 * Exports payload for encrypted cloud sync (includes pinHash inside AES-GCM ciphertext)
 * or for manual JSON export (omits pinHash to prevent offline PIN recovery from backup files).
 */
export function exportBackupPayload({ includePinHash = true } = {}) {
  const now = new Date().toISOString();
  const payload = {
    app: 'Meridian',
    version: 2,
    exportedAt: now,
    updatedAt: getLocalUpdatedAt() || now,
    expenses: loadExpenses(),
    incomeConfig: loadIncomeConfig(),
    statuses: loadAllStatuses(),
    theme: loadTheme(),
  };
  if (includePinHash) {
    payload.pinHash = getSavedPinHash();
  }
  return payload;
}

export function importBackupPayload(
  payload,
  { preserveRemoteTimestamp = false, allowPinHash = false } = {}
) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.expenses)) {
    throw new Error('Arquivo de backup inválido. Verifique se é um JSON exportado pelo Meridian.');
  }

  const sanitizedExpenses = payload.expenses.map(sanitizeExpense).filter(Boolean);
  if (payload.expenses.length > 0 && sanitizedExpenses.length === 0) {
    throw new Error('Nenhuma despesa válida encontrada no arquivo de backup.');
  }

  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STATUS_PREFIX)) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((k) => localStorage.removeItem(k));

  localStorage.setItem(SCHEMA_VERSION_KEY, CURRENT_SCHEMA_VERSION);
  saveExpenses(sanitizedExpenses, { touch: false });

  if (payload.incomeConfig) {
    saveIncomeConfig(sanitizeIncomeConfig(payload.incomeConfig), { touch: false });
  }

  if (payload.statuses && typeof payload.statuses === 'object') {
    Object.entries(payload.statuses).forEach(([key, value]) => {
      if (
        !FORBIDDEN_KEYS.has(key) &&
        key.startsWith(STATUS_PREFIX) &&
        (value === 'pago' || value === 'pendente')
      ) {
        localStorage.setItem(key, value);
      }
    });
  }

  if (payload.theme === 'system' || payload.theme === 'dark' || payload.theme === 'light') {
    saveTheme(payload.theme);
  }

  if (allowPinHash && payload.pinHash && typeof payload.pinHash === 'string' && /^[a-f0-9]{64}$/i.test(payload.pinHash)) {
    savePinHash(payload.pinHash);
  }

  if (preserveRemoteTimestamp && payload.updatedAt) {
    touchLocalUpdatedAt(payload.updatedAt);
  } else {
    touchLocalUpdatedAt();
  }

  return {
    expenses: loadExpenses(),
    incomeConfig: loadIncomeConfig(),
    statuses: loadAllStatuses(),
    theme: loadTheme(),
  };
}

export function resetAllData() {
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (
      key &&
      (key.startsWith(STATUS_PREFIX) ||
        key === EXPENSES_KEY ||
        key === INCOME_CONFIG_KEY ||
        key === SCHEMA_VERSION_KEY ||
        key === UPDATED_AT_KEY)
    ) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((k) => localStorage.removeItem(k));
  ensureDataSchema();

  return {
    expenses: loadExpenses(),
    incomeConfig: loadIncomeConfig(),
    statuses: loadAllStatuses(),
  };
}
