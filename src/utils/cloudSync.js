import {
  encryptGistPayload,
  decryptGistPayload,
  encryptLocalToken,
  decryptLocalToken,
} from './crypto';

const CLOUD_CONFIG_KEY = 'grana_cloud_sync_v1';
export const GIST_FILENAME = 'grana-sync.json';
const GIST_DESCRIPTION = 'Meridian — Sincronização Financeira Privada';
const GITHUB_API = 'https://api.github.com';

export const GITHUB_TOKEN_CREATE_URL =
  'https://github.com/settings/tokens/new?description=Meridian%20Sync&scopes=gist';

function readRawCloudConfig() {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.token && !parsed.tokenEnc) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Synchronous metadata check (never exposes plaintext token).
 */
export function loadCloudMeta() {
  const raw = readRawCloudConfig();
  if (!raw) return null;
  return {
    gistId: raw.gistId || null,
    username: raw.username || null,
    lastSyncedAt: raw.lastSyncedAt || null,
    lastRemoteUpdatedAt: raw.lastRemoteUpdatedAt || null,
    encrypted: Boolean(raw.tokenEnc),
    connected: Boolean(raw.tokenEnc || raw.token),
  };
}

/**
 * Asynchronously loads and decrypts the GitHub token from IndexedDB-backed protection.
 * Transparently migrates legacy plaintext tokens in localStorage to encrypted storage.
 */
export async function loadCloudConfigAsync() {
  const raw = readRawCloudConfig();
  if (!raw) return null;

  let token = null;
  if (raw.tokenEnc) {
    try {
      token = await decryptLocalToken(raw.tokenEnc);
    } catch {
      return null;
    }
  } else if (raw.token) {
    token = String(raw.token).trim();
    // Transparent migration: encrypt legacy plaintext token in localStorage
    try {
      await saveCloudConfigAsync({
        token,
        gistId: raw.gistId,
        username: raw.username,
        lastSyncedAt: raw.lastSyncedAt,
        lastRemoteUpdatedAt: raw.lastRemoteUpdatedAt || null,
      });
    } catch {
      // If IndexedDB/WebCrypto unavailable, keep working in memory
    }
  }

  if (!token) return null;
  return {
    token,
    gistId: raw.gistId || null,
    username: raw.username || null,
    lastSyncedAt: raw.lastSyncedAt || null,
    lastRemoteUpdatedAt: raw.lastRemoteUpdatedAt || null,
  };
}

/**
 * Saves cloud configuration encrypting the GitHub token via non-extractable Web Crypto key in IndexedDB
 * so raw tokens are never persisted in plaintext in localStorage.
 */
export async function saveCloudConfigAsync(config) {
  if (!config || !config.token) {
    localStorage.removeItem(CLOUD_CONFIG_KEY);
    return null;
  }

  const tokenEnc = await encryptLocalToken(config.token);
  const stored = {
    tokenEnc,
    gistId: config.gistId || null,
    username: config.username || null,
    lastSyncedAt: config.lastSyncedAt || null,
    lastRemoteUpdatedAt: config.lastRemoteUpdatedAt || null,
  };
  localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(stored));
  return loadCloudMeta();
}

export function clearCloudConfig() {
  localStorage.removeItem(CLOUD_CONFIG_KEY);
}

function buildHeaders(token) {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

async function githubFetch(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    cache: 'no-store',
    headers: {
      ...buildHeaders(token),
      ...(options.headers || {}),
    },
  });

  if (response.status === 401) {
    throw new Error('Token do GitHub inválido ou expirado.');
  }
  if (response.status === 403) {
    throw new Error('Token sem permissão "gist" ou limite de requisições atingido.');
  }
  if (response.status === 404) {
    const err = new Error('Gist de sincronização não encontrado.');
    err.status = 404;
    throw err;
  }
  if (!response.ok) {
    throw new Error(`Erro na nuvem (${response.status}).`);
  }

  return response.json();
}

export async function verifyGithubToken(token) {
  const user = await githubFetch(`${GITHUB_API}/user`, token);
  return {
    login: user.login,
    avatarUrl: user.avatar_url,
  };
}

export async function findExistingSyncGist(token) {
  for (let page = 1; page <= 3; page += 1) {
    const gists = await githubFetch(`${GITHUB_API}/gists?per_page=100&page=${page}`, token);
    if (!Array.isArray(gists) || gists.length === 0) break;

    const match = gists.find(
      (g) => g.files && Object.prototype.hasOwnProperty.call(g.files, GIST_FILENAME)
    );
    if (match) return match;
    if (gists.length < 100) break;
  }
  return null;
}

export async function createPrivateSyncGist(token, payload) {
  const encryptedEnvelope = await encryptGistPayload(payload, token);
  const created = await githubFetch(`${GITHUB_API}/gists`, token, {
    method: 'POST',
    body: JSON.stringify({
      description: GIST_DESCRIPTION,
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(encryptedEnvelope, null, 2),
        },
      },
    }),
  });
  return {
    gistId: created.id,
    remoteUpdatedAt: created.updated_at || new Date().toISOString(),
  };
}

/**
 * Pulls and decrypts the Gist payload (transparently supporting legacy plaintext payloads).
 */
export async function pullFromGist(token, gistId) {
  const gist = await githubFetch(`${GITHUB_API}/gists/${gistId}`, token);
  const file = gist?.files?.[GIST_FILENAME];
  if (!file) {
    return { payload: null, wasEncrypted: false, gistUpdatedAt: gist?.updated_at || null };
  }

  let content = file.content;
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url, { cache: 'no-store' });
    if (rawRes.ok) {
      content = await rawRes.text();
    }
  }

  if (!content) {
    return { payload: null, wasEncrypted: false, gistUpdatedAt: gist?.updated_at || null };
  }

  const parsed = JSON.parse(content);
  const { payload, wasEncrypted } = await decryptGistPayload(parsed, token);
  return {
    payload,
    wasEncrypted,
    gistUpdatedAt: gist?.updated_at || null,
  };
}

/**
 * Encrypts the payload with AES-256-GCM before writing to the private Gist.
 */
export async function pushToGist(token, gistId, payload) {
  const encryptedEnvelope = await encryptGistPayload(payload, token);
  const updated = await githubFetch(`${GITHUB_API}/gists/${gistId}`, token, {
    method: 'PATCH',
    body: JSON.stringify({
      description: GIST_DESCRIPTION,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(encryptedEnvelope, null, 2),
        },
      },
    }),
  });
  return {
    syncedAt: new Date().toISOString(),
    remoteUpdatedAt: updated?.updated_at || new Date().toISOString(),
  };
}

export function hasMeaningfulData(payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (Array.isArray(payload.expenses) && payload.expenses.length > 0) return true;
  const sal = Number(payload?.incomeConfig?.defaults?.salario) || 0;
  const ext = Number(payload?.incomeConfig?.defaults?.extra) || 0;
  return sal > 0 || ext > 0;
}

/**
 * Safe conflict merge when two devices edited offline simultaneously.
 * Preserves expenses from both sides (preferring the newer side on shared IDs)
 * and merges monthly payment statuses instead of blindly dropping changes.
 */
export function mergeSyncPayloads(localPayload, remotePayload) {
  if (!hasMeaningfulData(localPayload)) return remotePayload;
  if (!hasMeaningfulData(remotePayload)) return localPayload;

  const localTime = localPayload?.updatedAt ? Date.parse(localPayload.updatedAt) : 0;
  const remoteTime = remotePayload?.updatedAt ? Date.parse(remotePayload.updatedAt) : 0;
  const newer = localTime >= remoteTime ? localPayload : remotePayload;
  const older = localTime >= remoteTime ? remotePayload : localPayload;

  const expenseMap = new Map();
  (older.expenses || []).forEach((exp) => {
    if (exp?.id) expenseMap.set(exp.id, exp);
  });
  (newer.expenses || []).forEach((exp) => {
    if (exp?.id) expenseMap.set(exp.id, exp);
  });

  // Merge statuses: combine keys from both, preferring newer on conflicting keys
  const mergedStatuses = {
    ...(older.statuses || {}),
    ...(newer.statuses || {}),
  };

  // Merge income overrides per month
  const mergedOverrides = {
    ...(older?.incomeConfig?.overrides || {}),
    ...(newer?.incomeConfig?.overrides || {}),
  };

  const mergedIncome = {
    defaults: newer?.incomeConfig?.defaults || older?.incomeConfig?.defaults,
    overrides: mergedOverrides,
  };

  return {
    app: 'Meridian',
    version: 2,
    exportedAt: new Date().toISOString(),
    updatedAt: new Date(Math.max(localTime, remoteTime, Date.now())).toISOString(),
    expenses: Array.from(expenseMap.values()),
    incomeConfig: mergedIncome,
    statuses: mergedStatuses,
    theme: newer.theme || older.theme || 'system',
    pinHash: newer.pinHash || older.pinHash,
  };
}

/**
 * Connects using a GitHub Personal Access Token (scope: gist).
 * NEVER overwrites a populated remote Gist with an empty local state.
 * Transparently upgrades legacy plaintext Gists to AES-256-GCM encryption.
 */
export async function connectAndSync(token, localPayload, localUpdatedAt) {
  const cleanToken = token.trim();
  const user = await verifyGithubToken(cleanToken);
  const existing = await findExistingSyncGist(cleanToken);

  if (existing) {
    const { payload: remotePayload, wasEncrypted, gistUpdatedAt } = await pullFromGist(
      cleanToken,
      existing.id
    );
    const remoteHasData = hasMeaningfulData(remotePayload);
    const localHasData = hasMeaningfulData(localPayload);
    const remoteTime = remotePayload?.updatedAt ? Date.parse(remotePayload.updatedAt) : 0;
    const localTime = localUpdatedAt ? Date.parse(localUpdatedAt) : 0;

    let action = 'pulled';
    let finalPayload = remotePayload;
    let finalRemoteUpdatedAt = gistUpdatedAt;

    if (remoteHasData && !localHasData) {
      // Fresh/empty device: ALWAYS pull cloud data and never overwrite
      action = 'pulled';
      finalPayload = remotePayload;
      if (!wasEncrypted) {
        const res = await pushToGist(cleanToken, existing.id, remotePayload);
        finalRemoteUpdatedAt = res.remoteUpdatedAt;
      }
    } else if (!remoteHasData && localHasData) {
      const res = await pushToGist(cleanToken, existing.id, localPayload);
      action = 'pushed';
      finalPayload = localPayload;
      finalRemoteUpdatedAt = res.remoteUpdatedAt;
    } else if (remoteHasData && localHasData) {
      if (localTime > remoteTime) {
        const merged = mergeSyncPayloads(localPayload, remotePayload);
        const res = await pushToGist(cleanToken, existing.id, merged);
        action = 'merged';
        finalPayload = merged;
        finalRemoteUpdatedAt = res.remoteUpdatedAt;
      } else {
        action = 'pulled';
        finalPayload = remotePayload;
        if (!wasEncrypted) {
          const res = await pushToGist(cleanToken, existing.id, remotePayload);
          finalRemoteUpdatedAt = res.remoteUpdatedAt;
        }
      }
    } else {
      // Both empty
      const res = await pushToGist(cleanToken, existing.id, localPayload);
      action = 'pushed';
      finalPayload = localPayload;
      finalRemoteUpdatedAt = res.remoteUpdatedAt;
    }

    const meta = await saveCloudConfigAsync({
      token: cleanToken,
      gistId: existing.id,
      username: user.login,
      lastSyncedAt: new Date().toISOString(),
      lastRemoteUpdatedAt: finalRemoteUpdatedAt,
    });

    return { config: meta, action, payload: finalPayload };
  }

  // First device: create new encrypted private Gist
  const { gistId, remoteUpdatedAt } = await createPrivateSyncGist(cleanToken, localPayload);
  const meta = await saveCloudConfigAsync({
    token: cleanToken,
    gistId,
    username: user.login,
    lastSyncedAt: new Date().toISOString(),
    lastRemoteUpdatedAt: remoteUpdatedAt,
  });

  return { config: meta, action: 'created', payload: localPayload };
}

/**
 * Fetches the latest pinHash from the connected private Gist (encrypted or legacy)
 * while the lock screen is displayed.
 */
export async function syncPinHashFromCloud(savePinHashFn) {
  const cfg = await loadCloudConfigAsync();
  if (!cfg?.token) return { synced: false, reason: 'no_config' };

  let gistId = cfg.gistId;
  if (!gistId) {
    const existing = await findExistingSyncGist(cfg.token);
    if (!existing) return { synced: false, reason: 'no_gist' };
    gistId = existing.id;
    await saveCloudConfigAsync({ ...cfg, gistId });
  }

  const { payload: remote } = await pullFromGist(cfg.token, gistId);
  if (!remote || !Array.isArray(remote.expenses)) {
    return { synced: false, reason: 'invalid_cloud_data' };
  }

  if (remote?.pinHash && typeof remote.pinHash === 'string') {
    savePinHashFn(remote.pinHash);
    return { synced: true, pinHash: remote.pinHash };
  }
  return { synced: false, reason: 'no_pin' };
}

/**
 * Cloud-verified PIN recovery:
 * Only succeeds if the device has an active cloud sync AND the caller re-validates
 * ownership with a valid GitHub token that accesses and decrypts the synced Gist.
 */
export async function recoverPinWithCloudVerification(
  inputToken,
  newPin,
  updatePinFn
) {
  const currentMeta = loadCloudMeta();
  if (!currentMeta?.connected) {
    throw new Error('Recuperação bloqueada: não há sincronização ativa com a nuvem neste dispositivo.');
  }

  const cleanToken = String(inputToken || '').trim();
  if (!cleanToken) {
    throw new Error('Informe o token do GitHub vinculado à sua sincronização.');
  }

  const cleanedPin = String(newPin || '').replace(/\D/g, '');
  if (cleanedPin.length !== 4) {
    throw new Error('O novo PIN precisa ter exatamente 4 dígitos.');
  }

  // 1. Validate token ownership against GitHub
  const user = await verifyGithubToken(cleanToken);
  if (currentMeta.username && user.login !== currentMeta.username) {
    throw new Error('Este token pertence a outra conta GitHub e não pode recuperar este PIN.');
  }

  // 2. Locate and decrypt/validate the synchronized Gist
  let gistId = currentMeta.gistId;
  if (!gistId) {
    const existing = await findExistingSyncGist(cleanToken);
    if (!existing) {
      throw new Error('Nenhum dado sincronizado válido encontrado na nuvem.');
    }
    gistId = existing.id;
  }

  const { payload: remotePayload } = await pullFromGist(cleanToken, gistId);
  if (!remotePayload || !Array.isArray(remotePayload.expenses)) {
    throw new Error('Dados sincronizados na nuvem não puderam ser validados. Recuperação bloqueada.');
  }

  // 3. Apply new PIN hash locally and push updated encrypted payload to Gist
  const newHash = updatePinFn(cleanedPin);
  const updatedPayload = {
    ...remotePayload,
    pinHash: newHash,
    updatedAt: new Date().toISOString(),
  };
  const { syncedAt, remoteUpdatedAt } = await pushToGist(cleanToken, gistId, updatedPayload);

  await saveCloudConfigAsync({
    token: cleanToken,
    gistId,
    username: user.login,
    lastSyncedAt: syncedAt,
    lastRemoteUpdatedAt: remoteUpdatedAt,
  });

  return { payload: updatedPayload, syncedAt };
}
