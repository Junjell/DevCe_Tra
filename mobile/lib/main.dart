import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:location/location.dart';
import 'package:uuid/uuid.dart';

import 'config.dart';

void main() => runApp(const TrackerApp());

class TrackerApp extends StatelessWidget {
  const TrackerApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Personal GPS Tracker',
    theme: ThemeData(colorSchemeSeed: Colors.indigo, useMaterial3: true),
    home: const TrackerHome(),
  );
}

class TrackerHome extends StatefulWidget {
  const TrackerHome({super.key});
  @override
  State<TrackerHome> createState() => _TrackerHomeState();
}

class _TrackerHomeState extends State<TrackerHome> {
  final _storage = const FlutterSecureStorage();
  final _location = Location();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _deviceName = TextEditingController();
  StreamSubscription<LocationData>? _subscription;
  String? _token;
  String? _deviceUuid;
  String _message = 'Sign in to register this phone.';
  bool _busy = false;
  bool _sharing = false;

  @override
  void initState() {
    super.initState();
    _restoreSession();
  }

  @override
  void dispose() {
    _subscription?.cancel();
    _email.dispose();
    _password.dispose();
    _deviceName.dispose();
    super.dispose();
  }

  Future<void> _restoreSession() async {
    final token = await _storage.read(key: 'api_token');
    final uuid = await _storage.read(key: 'device_uuid');
    if (!mounted) return;
    setState(() { _token = token; _deviceUuid = uuid; });
    if (token != null && uuid != null) {
      _deviceName.text = await _storage.read(key: 'device_name') ?? 'My phone';
      setState(() => _message = 'Signed in. Confirm device registration, then enable sharing.');
    }
  }

  Future<Map<String, dynamic>> _api(String path, {Map<String, dynamic>? body, bool auth = true}) async {
    final headers = {'Content-Type': 'application/json'};
    if (auth && _token != null) headers['Authorization'] = 'Bearer $_token';
    final response = await http.post(
      Uri.parse('${AppConfig.apiBaseUrl}/$path'),
      headers: headers,
      body: jsonEncode(body ?? {}),
    ).timeout(const Duration(seconds: 20));
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(data['message'] ?? 'Server error ${response.statusCode}');
    }
    return data;
  }

  Future<void> _signIn({required bool create}) async {
    setState(() => _busy = true);
    try {
      final data = await _api(create ? 'register' : 'login',
        body: {'email': _email.text.trim(), 'password': _password.text},
        auth: false);
      if (create) {
        setState(() => _message = 'Account created. Tap Sign in.');
      } else {
        _token = data['token'] as String;
        await _storage.write(key: 'api_token', value: _token);
        await _ensureDevice();
        if (mounted) setState(() => _message = 'Signed in and device registered. Enable sharing when ready.');
      }
    } catch (e) {
      if (mounted) setState(() => _message = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<String> _getDeviceUuid() async {
    final existing = await _storage.read(key: 'device_uuid');
    if (existing != null) return existing;
    final created = const Uuid().v4();
    await _storage.write(key: 'device_uuid', value: created);
    return created;
  }

  Future<String> _platform() async => Platform.isIOS ? 'ios' : 'android';

  Future<void> _ensureDevice() async {
    if (_token == null) return;
    _deviceUuid = await _getDeviceUuid();
    if (_deviceName.text.trim().isEmpty) _deviceName.text = 'My phone';
    await _storage.write(key: 'device_name', value: _deviceName.text.trim());
    await _api('device-register', body: {
      'device_uuid': _deviceUuid,
      'device_name': _deviceName.text.trim(),
      'platform': await _platform(),
    });
  }

  Future<void> _setSharing(bool enabled) async {
    if (_token == null) {
      setState(() => _message = 'Sign in first.');
      return;
    }
    setState(() => _busy = true);
    try {
      await _ensureDevice();
      if (enabled) {
        bool serviceEnabled = await _location.serviceEnabled();
        if (!serviceEnabled) serviceEnabled = await _location.requestService();
        if (!serviceEnabled) throw Exception('Please enable Location Services.');
        PermissionStatus permission = await _location.hasPermission();
        if (permission == PermissionStatus.denied) permission = await _location.requestPermission();
        if (permission != PermissionStatus.granted && permission != PermissionStatus.grantedLimited) {
          throw Exception('Location permission was not granted.');
        }
        // Background mode asks the platform to continue location updates.
        // The user must also grant the platform's background/Always permission
        // in system settings where required.
        final bg = await _location.enableBackgroundMode(enable: true);
        if (bg != true) throw Exception('Background location mode could not be enabled. Check app permissions.');
        await _api('sharing', body: {'device_uuid': _deviceUuid, 'enabled': true});
        await _subscription?.cancel();
        _subscription = _location.onLocationChanged.listen((location) async {
          if (!_sharing && !enabled) return;
          final lat = location.latitude;
          final lng = location.longitude;
          if (lat == null || lng == null || _token == null) return;
          try {
            await _api('location-update', body: {
              'device_uuid': _deviceUuid,
              'latitude': lat,
              'longitude': lng,
              'accuracy': location.accuracy,
              'recorded_at': DateTime.now().toUtc().toIso8601String(),
            });
            if (mounted) setState(() => _message = 'Sharing enabled · Last upload: ${DateTime.now().toLocal()}');
          } catch (e) {
            if (mounted) setState(() => _message = 'Location update failed: $e');
          }
        });
        setState(() { _sharing = true; _message = 'Location sharing is active. You can stop it here at any time.'; });
      } else {
        await _subscription?.cancel();
        _subscription = null;
        await _location.enableBackgroundMode(enable: false);
        await _api('sharing', body: {'device_uuid': _deviceUuid, 'enabled': false});
        setState(() { _sharing = false; _message = 'Location sharing stopped.'; });
      }
    } catch (e) {
      if (mounted) setState(() => _message = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _logout() async {
    await _subscription?.cancel();
    _subscription = null;
    if (_deviceUuid != null && _token != null) {
      try { await _api('sharing', body: {'device_uuid': _deviceUuid, 'enabled': false}); } catch (_) {}
    }
    await _storage.delete(key: 'api_token');
    if (!mounted) return;
    setState(() { _token = null; _sharing = false; _message = 'Signed out. Location sharing has been stopped by this app.'; });
  }

  @override
  Widget build(BuildContext context) {
    final signedIn = _token != null;
    return Scaffold(
      appBar: AppBar(title: const Text('Personal GPS Tracker'), actions: [
        if (signedIn) IconButton(onPressed: _busy ? null : _logout, icon: const Icon(Icons.logout), tooltip: 'Sign out')
      ]),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        const Icon(Icons.location_on, size: 58, color: Colors.indigo),
        const SizedBox(height: 12),
        Text(signedIn ? 'This device' : 'Sign in or create an account',
          style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 16),
        if (!signedIn) ...[
          TextField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
          TextField(controller: _password, obscureText: true, decoration: const InputDecoration(labelText: 'Password (12+ characters)')),
          const SizedBox(height: 12),
          FilledButton(onPressed: _busy ? null : () => _signIn(create: false), child: const Text('Sign in')),
          OutlinedButton(onPressed: _busy ? null : () => _signIn(create: true), child: const Text('Create account')),
        ] else ...[
          TextField(controller: _deviceName, decoration: const InputDecoration(labelText: 'Device name')),
          const SizedBox(height: 12),
          OutlinedButton(onPressed: _busy ? null : _ensureDevice, child: const Text('Save / register device')),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Share this device location'),
            subtitle: Text(_sharing ? 'Sharing is active' : 'Location is not being shared'),
            value: _sharing,
            onChanged: _busy ? null : _setSharing,
          ),
          const Text('When enabled, this app requests location access and sends updates to your account. Android may show an ongoing notification. Location updates can be delayed or stopped by operating-system and battery restrictions.',
            style: TextStyle(fontSize: 13, color: Colors.black54)),
        ],
        const SizedBox(height: 20),
        Card(child: Padding(padding: const EdgeInsets.all(14), child: Text(_message))),
        if (_busy) const Center(child: Padding(padding: EdgeInsets.all(12), child: CircularProgressIndicator())),
      ]),
    );
  }
}
