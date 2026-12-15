import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import type { BiometricCapabilities, SecuritySettings } from '@/types';

const KEY_APP_LOCK_ENABLED = 'keeply_app_lock_enabled';
const KEY_BIOMETRIC_ENABLED = 'keeply_biometric_enabled';
const KEY_AUTO_LOCK_ENABLED = 'keeply_auto_lock_enabled';
const KEY_NOTIFICATIONS_ENABLED = 'keeply_notifications_enabled';
const KEY_PIN_HASH = 'keeply_pin_hash';

const PIN_PATTERN = /^\d{4,6}$/;

/**
 * Pure TypeScript SHA-256 implementation (FIPS 180-4) for PIN hashing on Hermes/React Native
 * without requiring native crypto dependencies.
 */
function sha256Hex(input: string): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  const bytes = encodeUtf8(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

function rotr(value: number, bits: number): number {
  return ((value >>> bits) | (value << (32 - bits))) >>> 0;
}

function encodeUtf8(value: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value);
  }
  const encoded = unescape(encodeURIComponent(value));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) {
    out[i] = encoded.charCodeAt(i);
  }
  return out;
}

function createRandomSalt(): string {
  const globalCrypto = globalThis.crypto as
    | { getRandomValues?: (array: Uint8Array) => Uint8Array }
    | undefined;
  const bytes = new Uint8Array(16);
  if (globalCrypto && typeof globalCrypto.getRandomValues === 'function') {
    globalCrypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function isSecureStoreSupported(): Promise<boolean> {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

async function readSecureItem(key: string): Promise<string | null> {
  if (!(await isSecureStoreSupported())) {
    return null;
  }
  return SecureStore.getItemAsync(key);
}

async function writeSecureItem(key: string, value: string): Promise<void> {
  if (!(await isSecureStoreSupported())) {
    throw new Error('SecureStore is not available on this platform.');
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteSecureItem(key: string): Promise<void> {
  if (!(await isSecureStoreSupported())) {
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

/**
 * Checks device biometric hardware availability and enrolled authentication methods.
 */
export async function getBiometricCapabilities(): Promise<BiometricCapabilities> {
  try {
    const [hasHardware, isEnrolled, supportedTypes, securityLevel] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
      LocalAuthentication.getEnrolledLevelAsync(),
    ]);

    return {
      hasHardware,
      isEnrolled,
      supportedTypes,
      securityLevel,
    };
  } catch {
    return {
      hasHardware: false,
      isEnrolled: false,
      supportedTypes: [],
      securityLevel: LocalAuthentication.SecurityLevel.NONE,
    };
  }
}

/**
 * Prompts the user to authenticate using device biometrics (fingerprint/face) with optional
 * device passcode fallback.
 */
export async function authenticateWithBiometrics(
  promptMessage = 'Unlock Keeply Vault'
): Promise<LocalAuthentication.LocalAuthenticationResult> {
  return LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Use PIN',
    disableDeviceFallback: false,
  });
}

/**
 * Validates and securely stores a salted SHA-256 hash of the user's 4-6 digit PIN.
 */
export async function setVaultPin(pin: string): Promise<void> {
  if (!PIN_PATTERN.test(pin)) {
    throw new Error('PIN must be 4 to 6 numeric digits.');
  }

  const salt = createRandomSalt();
  const digest = sha256Hex(`${salt}:${pin}`);
  await writeSecureItem(KEY_PIN_HASH, `${salt}:${digest}`);
}

/**
 * Verifies a candidate PIN against the salted hash stored in SecureStore.
 */
export async function verifyVaultPin(pin: string): Promise<boolean> {
  if (!PIN_PATTERN.test(pin)) {
    return false;
  }

  const stored = await readSecureItem(KEY_PIN_HASH);
  if (!stored) {
    return false;
  }

  const parts = stored.split(':');
  if (parts.length !== 2) {
    return false;
  }

  const [salt, expectedDigest] = parts;
  const candidateDigest = sha256Hex(`${salt}:${pin}`);
  return constantTimeEqual(candidateDigest, expectedDigest);
}

export async function hasVaultPin(): Promise<boolean> {
  const stored = await readSecureItem(KEY_PIN_HASH);
  return Boolean(stored);
}

export async function clearVaultPin(): Promise<void> {
  await deleteSecureItem(KEY_PIN_HASH);
  await setAppLockEnabled(false);
  await setBiometricEnabled(false);
  await setAutoLockEnabled(false);
}

export async function setAppLockEnabled(enabled: boolean): Promise<void> {
  if (!(await isSecureStoreSupported())) {
    return;
  }
  await SecureStore.setItemAsync(KEY_APP_LOCK_ENABLED, enabled ? 'true' : 'false');
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  if (!(await isSecureStoreSupported())) {
    return;
  }
  await SecureStore.setItemAsync(KEY_BIOMETRIC_ENABLED, enabled ? 'true' : 'false');
}

export async function setAutoLockEnabled(enabled: boolean): Promise<void> {
  if (!(await isSecureStoreSupported())) {
    return;
  }
  await SecureStore.setItemAsync(KEY_AUTO_LOCK_ENABLED, enabled ? 'true' : 'false');
}

export async function setNotificationsEnabledPref(enabled: boolean): Promise<void> {
  if (!(await isSecureStoreSupported())) {
    return;
  }
  await SecureStore.setItemAsync(KEY_NOTIFICATIONS_ENABLED, enabled ? 'true' : 'false');
}

export async function getSecuritySettings(): Promise<SecuritySettings> {
  const [appLockRaw, biometricRaw, autoLockRaw, notificationsRaw, pinHash] = await Promise.all([
    readSecureItem(KEY_APP_LOCK_ENABLED),
    readSecureItem(KEY_BIOMETRIC_ENABLED),
    readSecureItem(KEY_AUTO_LOCK_ENABLED),
    readSecureItem(KEY_NOTIFICATIONS_ENABLED),
    readSecureItem(KEY_PIN_HASH),
  ]);

  return {
    appLockEnabled: appLockRaw === 'true',
    biometricEnabled: biometricRaw === 'true',
    autoLockEnabled: autoLockRaw === null ? true : autoLockRaw === 'true',
    notificationsEnabled: notificationsRaw === null ? true : notificationsRaw === 'true',
    hasPin: Boolean(pinHash),
  };
}
