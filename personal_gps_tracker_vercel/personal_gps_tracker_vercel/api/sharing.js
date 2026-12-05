const { sql, send, cors, method, body, auth, fail } = require('../lib/http');
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (!method(req, res, 'POST')) return;
  try {
    const user = await auth(req); if (!user) return send(res, 401, { message: 'Authentication token is missing or expired.' });
    const { device_uuid, enabled } = body(req);
    if (typeof device_uuid !== 'string' || typeof enabled !== 'boolean') return send(res, 400, { message: 'device_uuid and boolean enabled are required.' });
    const rows = await sql()`UPDATE devices SET sharing_enabled = ${enabled}, last_seen = NOW() WHERE user_id = ${user.id} AND device_uuid = ${device_uuid} RETURNING device_uuid, sharing_enabled`;
    if (!rows.length) return send(res, 404, { message: 'Device not found in this account.' });
    send(res, 200, { message: enabled ? 'Location sharing enabled.' : 'Location sharing stopped.', device: rows[0] });
  } catch (e) { fail(res, e); }
};
