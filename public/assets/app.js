const API = '/api';
let map;
let markers = [];
const $ = id => document.getElementById(id);
const token = () => localStorage.getItem('gps_token');

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (token()) headers.Authorization = `Bearer ${token()}`;
  const response = await fetch(`${API}/${path}`, { ...options, headers, cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
  return data;
}
function showDashboard() {
  $('authPanel').classList.add('hidden'); $('dashboard').classList.remove('hidden'); $('logoutBtn').classList.remove('hidden');
  initMap(); setTimeout(() => map.invalidateSize(), 100); loadDevices();
}
function showLogin() {
  $('authPanel').classList.remove('hidden'); $('dashboard').classList.add('hidden'); $('logoutBtn').classList.add('hidden');
}
function initMap() {
  if (map) return;
  map = L.map('map').setView([12.8797, 121.7740], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
}
function fmt(value) { return value ? new Date(value).toLocaleString() : 'No location received yet'; }
function safeText(tag, className, value) { const el = document.createElement(tag); if (className) el.className = className; el.textContent = value; return el; }
async function loadDevices() {
  try {
    const data = await request('devices');
    $('deviceCount').textContent = data.devices.length;
    $('sharingCount').textContent = data.devices.filter(d => d.sharing_enabled === true).length;
    $('deviceList').replaceChildren(); markers.forEach(m => map.removeLayer(m)); markers = [];
    data.devices.forEach(d => {
      const div = safeText('div', 'device', '');
      div.append(safeText('strong', '', d.device_name));
      div.append(safeText('small', '', `${d.platform.toUpperCase()} · ${d.sharing_enabled ? 'Sharing enabled' : 'Sharing paused'} · Updated: ${fmt(d.recorded_at)}`));
      div.append(safeText('div', `status ${d.sharing_enabled ? 'on' : 'off'}`, d.sharing_enabled ? '● SHARING ENABLED' : '● NOT SHARING'));
      $('deviceList').append(div);
      if (d.latitude !== null && d.longitude !== null) {
        const marker = L.marker([Number(d.latitude), Number(d.longitude)]).addTo(map)
          .bindPopup(`<strong>${escapeHtml(d.device_name)}</strong><br>${escapeHtml(fmt(d.recorded_at))}`);
        markers.push(marker);
      }
    });
    if (markers.length === 1) map.setView(markers[0].getLatLng(), 15);
    else if (markers.length > 1) map.fitBounds(L.featureGroup(markers).getBounds().pad(.2));
  } catch (e) {
    if (/token|authentication/i.test(e.message)) { localStorage.removeItem('gps_token'); showLogin(); }
    $('authMessage').textContent = e.message;
  }
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('authMessage').textContent = 'Signing in…';
  try { const data = await request('login', { method: 'POST', body: JSON.stringify({ email: $('email').value, password: $('password').value }) }); localStorage.setItem('gps_token', data.token); showDashboard(); }
  catch (err) { $('authMessage').textContent = err.message; }
});
$('registerForm').addEventListener('submit', async e => {
  e.preventDefault();
  try { const data = await request('register', { method: 'POST', body: JSON.stringify({ email: $('newEmail').value, password: $('newPassword').value }) }); $('authMessage').textContent = data.message; }
  catch (err) { $('authMessage').textContent = err.message; }
});
$('logoutBtn').addEventListener('click', () => { localStorage.removeItem('gps_token'); showLogin(); });
$('refreshBtn').addEventListener('click', loadDevices);
if (token()) showDashboard(); else showLogin();
setInterval(() => { if (token() && !$('dashboard').classList.contains('hidden')) loadDevices(); }, 15000);
