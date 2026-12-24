import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { sqlite } from '../db/client';

const passwordHashBytes = 64;
const dummySalt = '00000000000000000000000000000000';

type LocalAccountRow = {
  username: string;
  password_salt: string;
  password_hash: string;
};

function derivePasswordHash(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, Buffer.from(salt, 'hex'), passwordHashBytes, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export async function createLocalAccount(username: string, password: string): Promise<boolean> {
  const normalizedUsername = normalizeUsername(username);
  const salt = randomBytes(16).toString('hex');
  const passwordHash = (await derivePasswordHash(password, salt)).toString('hex');
  const result = sqlite
    .query(
      'INSERT OR IGNORE INTO local_accounts (username, password_salt, password_hash, created_at) VALUES (?, ?, ?, ?)'
    )
    .run(normalizedUsername, salt, passwordHash, new Date().toISOString());

  return result.changes === 1;
}

export async function verifyLocalAccount(username: string, password: string): Promise<boolean> {
  const normalizedUsername = normalizeUsername(username);
  const account = sqlite
    .query('SELECT username, password_salt, password_hash FROM local_accounts WHERE username = ?')
    .get(normalizedUsername) as LocalAccountRow | null;

  const salt = account?.password_salt ?? dummySalt;
  const candidateHash = await derivePasswordHash(password, salt);
  if (!account) return false;

  const expectedHash = Buffer.from(account.password_hash, 'hex');
  return expectedHash.length === candidateHash.length && timingSafeEqual(expectedHash, candidateHash);
}
