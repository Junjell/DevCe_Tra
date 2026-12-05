const { sql, send, cors, method, body, cleanEmail, validEmail, verifyPassword, newToken, hashToken, fail } = require('../lib/http');
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (!method(req, res, 'POST')) return;
  try {
    const email = cleanEmail(body(req).email), password = body(req).password;
    if (!validEmail(email) || typeof password !== 'string') return send(res, 400, { message: 'Email and password are required.' });
    const users = await sql()`SELECT id, password_hash FROM users WHERE email = ${email} LIMIT 1`;
    if (!users[0] || !(await verifyPassword(password, users[0].password_hash))) return send(res, 401, { message: 'Invalid email or password.' });
    const token = newToken();
    await sql()`INSERT INTO api_tokens (user_id, token_hash, expires_at) VALUES (${users[0].id}, ${hashToken(token)}, NOW() + INTERVAL '30 days')`;
    send(res, 200, { token, token_type: 'Bearer', expires_in: 2592000 });
  } catch (e) { fail(res, e); }
};
