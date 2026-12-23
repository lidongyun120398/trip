import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';

const keyLength = 64;

function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, (error, key) => error ? reject(error) : resolve(key));
  });
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, keyLength).toString('hex');
  return salt + ':' + hash;
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveKey(password, salt);
  return salt + ':' + hash.toString('hex');
}

export async function verifyPassword(password: string, stored?: string): Promise<boolean> {
  const match = /^([a-f0-9]{32}):([a-f0-9]{128})$/.exec(stored ?? '');
  const salt = match?.[1] ?? randomBytes(16).toString('hex');
  const actual = await deriveKey(password, salt);
  return match !== null && timingSafeEqual(actual, Buffer.from(match[2], 'hex'));
}
