const { sql, send, cors, method, body, cleanEmail, validEmail, passwordHash, fail } = require('../lib/http');
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (!method(req, res, 'POST')) return;
  try {
    const { email, password } = body(req);
    const normalized = cleanEmail(email);
    if (!validEmail(normalized) || typeof password !== 'string' || password.length < 12 || password.length > 200) {
      return send(res, 400, { message: 'Enter a valid email and a password between 12 and 200 characters.' });
    }
    const rows = await sql()`INSERT INTO users (email, password_hash) VALUES (${normalized}, ${await passwordHash(password)}) ON CONFLICT (email) DO NOTHING RETURNING id`;
    if (!rows.length) return send(res, 409, { message: 'An account with this email already exists.' });
    send(res, 201, { message: 'Account created. You can now sign in.' });
  } catch (e) { if (e.code === '23505') return send(res, 409, { message: 'An account with this email already exists.' }); fail(res, e); }
};
