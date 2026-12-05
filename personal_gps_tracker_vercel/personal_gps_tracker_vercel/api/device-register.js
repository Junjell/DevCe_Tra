const { sql, send, cors, method, body, auth, fail } = require('../lib/http');
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (!method(req, res, 'POST')) return;
  try {
    const user = await auth(req); if (!user) return send(res, 401, { message: 'Authentication token is missing or expired.' });
    const { device_uuid, device_name, platform } = body(req);
    if (typeof device_uuid !== 'string' || device_uuid.length < 8 || device_uuid.length > 100 || typeof device_name !== 'string' || !device_name.trim() || device_name.length > 100 || !['android','ios'].includes(platform)) return send(res, 400, { message: 'Valid device_uuid, device_name, and platform (android or ios) are required.' });
    const rows = await sql()`INSERT INTO devices (user_id, device_uuid, device_name, platform, last_seen) VALUES (${user.id}, ${device_uuid}, ${device_name.trim()}, ${platform}, NOW()) ON CONFLICT (user_id, device_uuid) DO UPDATE SET device_name = EXCLUDED.device_name, platform = EXCLUDED.platform, last_seen = NOW() RETURNING id, device_uuid, device_name, platform, sharing_enabled`;
    send(res, 200, { message: 'Device registered.', device: rows[0] });
  } catch (e) { fail(res, e); }
};
