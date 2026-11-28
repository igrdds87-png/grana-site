const PIN_HASH_KEY = 'grana_pin_hash_v1';
const PIN_UNLOCKED_KEY = 'grana_pin_unlocked_v1';
const PIN_ATTEMPTS_KEY = 'meridian_pin_attempts_v1';
const PIN_SALT = 'grana-pin-v1:';

// Pure JS SHA-256 preserved for 100% compatibility with existing stored pinHash
function sha256(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;

  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate += 1) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      primeCounter += 1;
    }
  }

  let msg = ascii + '\x80';
  while ((msg.length % 64) - 56) msg += '\x00';
  for (let i = 0; i < msg.length; i += 1) {
    const j = msg.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i += 1) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }

    for (let i = 0; i < 8; i += 1) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i += 1) {
    for (let j = 3; j + 1; j -= 1) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export function hashPin(pin) {
  return sha256(`${PIN_SALT}${String(pin).trim()}`);
}

// Initial fallback hash preserved only for unconfigured devices before first sync/change
const DEFAULT_PIN_HASH = hashPin('2026');

export function getSavedPinHash() {
  try {
    return localStorage.getItem(PIN_HASH_KEY) || DEFAULT_PIN_HASH;
  } catch {
    return DEFAULT_PIN_HASH;
  }
}

export function savePinHash(pinHash) {
  if (!pinHash || typeof pinHash !== 'string') return;
  localStorage.setItem(PIN_HASH_KEY, pinHash);
}

export function updatePin(newPin) {
  const cleaned = String(newPin || '').replace(/\D/g, '');
  if (cleaned.length !== 4) {
    throw new Error('O PIN precisa ter exatamente 4 dígitos.');
  }
  const hashed = hashPin(cleaned);
  savePinHash(hashed);
  return hashed;
}

export function verifyPin(inputPin) {
  return hashPin(inputPin) === getSavedPinHash();
}

export function isDeviceUnlocked() {
  try {
    return localStorage.getItem(PIN_UNLOCKED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDeviceUnlocked(unlocked) {
  if (unlocked) {
    localStorage.setItem(PIN_UNLOCKED_KEY, 'true');
  } else {
    localStorage.removeItem(PIN_UNLOCKED_KEY);
  }
}

// Progressive backoff after repeated wrong PIN attempts
export function getPinLockoutState() {
  try {
    const raw = localStorage.getItem(PIN_ATTEMPTS_KEY);
    if (!raw) return { count: 0, remainingMs: 0 };
    const parsed = JSON.parse(raw);
    const count = Number(parsed?.count) || 0;
    const lockedUntil = Number(parsed?.lockedUntil) || 0;
    const remainingMs = Math.max(0, lockedUntil - Date.now());
    return { count, remainingMs };
  } catch {
    return { count: 0, remainingMs: 0 };
  }
}

export function recordPinFailure() {
  const current = getPinLockoutState();
  const nextCount = current.count + 1;
  let lockoutSeconds = 0;
  if (nextCount >= 10) lockoutSeconds = 300;
  else if (nextCount >= 8) lockoutSeconds = 120;
  else if (nextCount >= 5) lockoutSeconds = 30;

  const lockedUntil = lockoutSeconds > 0 ? Date.now() + lockoutSeconds * 1000 : 0;
  try {
    localStorage.setItem(
      PIN_ATTEMPTS_KEY,
      JSON.stringify({ count: nextCount, lockedUntil })
    );
  } catch {
    // ignore storage errors
  }
  return { count: nextCount, remainingMs: lockoutSeconds * 1000 };
}

export function clearPinFailures() {
  try {
    localStorage.removeItem(PIN_ATTEMPTS_KEY);
  } catch {
    // ignore
  }
}
