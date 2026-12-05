const { sql, send, cors, method, auth, fail } = require('../lib/http');
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (!method(req, res, 'GET')) return;
  try {
    const user = await auth(req); if (!user) return send(res, 401, { message: 'Authentication token is missing or expired.' });
    const devices = await sql()`SELECT d.device_uuid, d.device_name, d.platform, d.sharing_enabled, d.last_seen, latest.latitude, latest.longitude, latest.accuracy, latest.recorded_at FROM devices d LEFT JOIN LATERAL (SELECT latitude, longitude, accuracy, recorded_at FROM locations WHERE device_id = d.id ORDER BY recorded_at DESC, id DESC LIMIT 1) latest ON TRUE WHERE d.user_id = ${user.id} ORDER BY d.created_at DESC`;
    send(res, 200, { devices });
  } catch (e) { fail(res, e); }
};
