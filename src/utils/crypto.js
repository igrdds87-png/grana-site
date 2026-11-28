const DB_NAME = 'meridian_keystore_v1';
const STORE_NAME = 'keys';
const DEVICE_KEY_ID = 'device_token_key_v1';

export const E2EE_FORMAT = 'meridian-e2ee-v1';
const PBKDF2_ITERATIONS = 210000;

function ensureWebCrypto() {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      'Web Crypto API indisponível. Use HTTPS ou localhost para sincronização criptografada.'
    );
  }
  return globalThis.crypto;
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveGistKey(secret, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const cryptoApi = ensureWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    encoder.encode(String(secret).trim()),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return cryptoApi.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts the sync payload with AES-256-GCM using a PBKDF2-SHA256 key derived from the GitHub token.
 */
export async function encryptGistPayload(payload, token) {
  const cryptoApi = ensureWebCrypto();
  const salt = cryptoApi.getRandomValues(new Uint8Array(16));
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));
  const key = await deriveGistKey(token, salt, PBKDF2_ITERATIONS);

  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext
  );

  return {
    format: E2EE_FORMAT,
    alg: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    updatedAt: payload?.updatedAt || new Date().toISOString(),
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

/**
 * Decrypts an encrypted Gist envelope OR transparently passes through legacy plaintext JSON
 * so existing cloud data is never lost during migration.
 */
export async function decryptGistPayload(parsed, token) {
  if (!parsed || typeof parsed !== 'object') {
    return { payload: null, wasEncrypted: false };
  }

  // Backward compatibility: legacy unencrypted Gist payload
  if (parsed.format !== E2EE_FORMAT) {
    if (Array.isArray(parsed.expenses)) {
      return { payload: parsed, wasEncrypted: false };
    }
    return { payload: null, wasEncrypted: false };
  }

  const cryptoApi = ensureWebCrypto();
  const salt = base64ToBytes(parsed.salt);
  const iv = base64ToBytes(parsed.iv);
  const ciphertext = base64ToBytes(parsed.ciphertext);
  const iterations = Number(parsed.iterations) || PBKDF2_ITERATIONS;

  try {
    const key = await deriveGistKey(token, salt, iterations);
    const plainBuffer = await cryptoApi.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );
    const decoded = new TextDecoder().decode(plainBuffer);
    return { payload: JSON.parse(decoded), wasEncrypted: true };
  } catch {
    throw new Error(
      'Não foi possível descriptografar os dados na nuvem. Verifique se está usando o mesmo token do GitHub.'
    );
  }
}

// --- Non-extractable device AES-GCM key in IndexedDB to protect token at rest in localStorage ---

function openKeystoreDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Erro ao abrir IndexedDB'));
  });
}

async function getOrCreateDeviceKey() {
  const cryptoApi = ensureWebCrypto();
  const db = await openKeystoreDb();

  const existing = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(DEVICE_KEY_ID);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });

  if (existing) {
    db.close();
    return existing;
  }

  const newKey = await cryptoApi.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable
    ['encrypt', 'decrypt']
  );

  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req = tx.objectStore(STORE_NAME).put(newKey, DEVICE_KEY_ID);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });

  db.close();
  return newKey;
}

export async function encryptLocalToken(token) {
  const cryptoApi = ensureWebCrypto();
  const key = await getOrCreateDeviceKey();
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(String(token).trim());
  const cipher = await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  return {
    v: 1,
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(cipher)),
  };
}

export async function decryptLocalToken(tokenEnc) {
  if (!tokenEnc?.iv || !tokenEnc?.data) return null;
  const cryptoApi = ensureWebCrypto();
  const key = await getOrCreateDeviceKey();
  const iv = base64ToBytes(tokenEnc.iv);
  const cipher = base64ToBytes(tokenEnc.data);
  const plain = await cryptoApi.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}
