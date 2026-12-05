const { sql, send, cors, method, body, auth, fail } = require('../lib/http');
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (!method(req, res, 'POST')) return;
  try {
    const user = await auth(req); if (!user) return send(res, 401, { message: 'Authentication token is missing or expired.' });
    const { device_uuid, latitude, longitude, accuracy, recorded_at } = body(req);
    const lat = Number(latitude), lng = Number(longitude);
    if (typeof device_uuid !== 'string' || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) return send(res, 400, { message: 'Valid device_uuid, latitude, and longitude are required.' });
    const timestamp = recorded_at ? new Date(recorded_at) : new Date();
    if (Number.isNaN(timestamp.getTime()) || timestamp.getTime() > Date.now() + 5 * 60 * 1000) return send(res, 400, { message: 'recorded_at must be a valid timestamp and cannot be far in the future.' });
    const devices = await sql()`SELECT id FROM devices WHERE user_id = ${user.id} AND device_uuid = ${device_uuid} AND sharing_enabled = TRUE LIMIT 1`;
    if (!devices.length) return send(res, 403, { message: 'This device is not registered to your account or sharing is disabled.' });
    const acc = accuracy === null || accuracy === undefined ? null : Number(accuracy);
    if (acc !== null && (!Number.isFinite(acc) || acc < 0 || acc > 100000)) return send(res, 400, { message: 'accuracy must be a valid non-negative number.' });
    await sql()`INSERT INTO locations (device_id, latitude, longitude, accuracy, recorded_at) VALUES (${devices[0].id}, ${lat}, ${lng}, ${acc}, ${timestamp.toISOString()})`;
    await sql()`UPDATE devices SET last_seen = NOW() WHERE id = ${devices[0].id}`;
    send(res, 201, { message: 'Location received.' });
  } catch (e) { fail(res, e); }
};
