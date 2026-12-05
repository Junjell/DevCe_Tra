const { sql, send, cors, method, auth, fail } = require('../lib/http');
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (!method(req, res, 'GET')) return;
  try {
    const user = await auth(req); if (!user) return send(res, 401, { message: 'Authentication token is missing or expired.' });
    const uuid = typeof req.query?.device_uuid === 'string' ? req.query.device_uuid : '';
    const rawLimit = Number(req.query?.limit || 100), limit = Number.isFinite(rawLimit) ? Math.min(500, Math.max(1, Math.floor(rawLimit))) : 100;
    if (!uuid) return send(res, 400, { message: 'device_uuid is required.' });
    const rows = await sql()`SELECT l.latitude, l.longitude, l.accuracy, l.recorded_at, l.received_at FROM locations l JOIN devices d ON d.id = l.device_id WHERE d.user_id = ${user.id} AND d.device_uuid = ${uuid} ORDER BY l.recorded_at DESC LIMIT ${limit}`;
    send(res, 200, { locations: rows });
  } catch (e) { fail(res, e); }
};
