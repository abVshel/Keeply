/**
 * Generates a collision-resistant local identifier compatible with Hermes/React Native
 * without requiring Node's `crypto` module.
 */
export function generateId(prefix?: string): string {
  const timestamp = Date.now().toString(36);
  const randomHex = getRandomHex(12);
  const baseId = `${timestamp}_${randomHex}`;
  return prefix ? `${prefix}_${baseId}` : baseId;
}

function getRandomHex(length: number): string {
  const globalCrypto = globalThis.crypto as
    | { getRandomValues?: (array: Uint8Array) => Uint8Array }
    | undefined;

  if (globalCrypto && typeof globalCrypto.getRandomValues === 'function') {
    const byteCount = Math.ceil(length / 2);
    const bytes = new Uint8Array(byteCount);
    globalCrypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, length);
  }

  let output = '';
  while (output.length < length) {
    output += Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, '0');
  }
  return output.slice(0, length);
}
