const { randomBytes, createHash, scrypt: scryptCallback, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { neon } = require('@neondatabase/serverless');
const scrypt = promisify(scryptCallback);

let sqlClient;
function sql() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');
  if (!sqlClient) sqlClient = neon(process.env.DATABASE_URL);
  return sqlClient;
}
function send(res, status, payload) {
  res.status(status).json(payload);
}
function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}
function method(req, res, allowed) {
  if (req.method !== allowed) { send(res, 405, { message: `Use ${allowed}.` }); return false; }
  return true;
}
function body(req) {
  const data = req.body;
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}
function cleanEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}
function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254; }
function newToken() { return randomBytes(32).toString('base64url'); }
function hashToken(token) { return createHash('sha256').update(token).digest('hex'); }
async function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${derived.toString('hex')}`;
}
async function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored).split(':');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const actual = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
async function auth(req) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
  if (!match) return null;
  const rows = await sql()`
    SELECT u.id, u.email FROM api_tokens t
    JOIN users u ON u.id = t.user_id
    WHERE t.token_hash = ${hashToken(match[1])} AND t.expires_at > NOW()
    LIMIT 1`;
  return rows[0] || null;
}
function fail(res, error) {
  console.error(error);
  send(res, 500, { message: 'Server error. Check the Vercel function logs.' });
}
module.exports = { sql, send, cors, method, body, cleanEmail, validEmail, newToken, hashToken, passwordHash, verifyPassword, auth, fail };
