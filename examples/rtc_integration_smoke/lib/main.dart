import 'dart:async';

import 'package:flutter/material.dart';
import 'package:funint_rtc_module/funint_rtc_module.dart';

void main() {
  runApp(const RtcSmokeApp());
}

class RtcSmokeConfig {
  const RtcSmokeConfig({
    required this.appId,
    required this.appKey,
    required this.clientApiKey,
    required this.signalingUrl,
    required this.apiBaseUrl,
    required this.roomId,
    required this.userId,
    required this.rtcMode,
    required this.youtubeVideo,
    required this.autoStart,
  });

  factory RtcSmokeConfig.fromEnvironment() {
    const signalingUrl = String.fromEnvironment(
      'FUNINT_RTC_SIGNALING_URL',
      defaultValue: 'http://10.0.2.2:4000',
    );

    return const RtcSmokeConfig(
      appId: String.fromEnvironment(
        'FUNINT_RTC_APP_ID',
        defaultValue: 'local-rtc-client',
      ),
      appKey: String.fromEnvironment(
        'FUNINT_RTC_APP_KEY',
        defaultValue: 'rtc-dev-app-key',
      ),
      clientApiKey: String.fromEnvironment(
        'FUNINT_RTC_CLIENT_API_KEY',
        defaultValue: 'rtc-dev-api-key',
      ),
      signalingUrl: signalingUrl,
      apiBaseUrl: String.fromEnvironment(
        'FUNINT_RTC_API_BASE_URL',
        defaultValue: signalingUrl,
      ),
      roomId: String.fromEnvironment(
        'FUNINT_RTC_ROOM_ID',
        defaultValue: 'flutter-smoke-room',
      ),
      userId: String.fromEnvironment('FUNINT_RTC_USER_ID'),
      rtcMode: String.fromEnvironment(
        'FUNINT_RTC_MODE',
        defaultValue: FunintRtcMode.groupVoice,
      ),
      youtubeVideo: String.fromEnvironment(
        'FUNINT_RTC_YOUTUBE_VIDEO',
        defaultValue: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      ),
      autoStart: bool.fromEnvironment('FUNINT_RTC_AUTO_START'),
    );
  }

  final String appId;
  final String appKey;
  final String clientApiKey;
  final String signalingUrl;
  final String apiBaseUrl;
  final String roomId;
  final String userId;
  final String rtcMode;
  final String youtubeVideo;
  final bool autoStart;

  bool get youtubeMode =>
      FunintRtcMode.normalize(rtcMode) == FunintRtcMode.youtube;
}

class RtcSmokeApp extends StatelessWidget {
  const RtcSmokeApp({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = ColorScheme.fromSeed(
      seedColor: const Color(0xff0f766e),
    );

    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'RTC Smoke',
      theme: ThemeData(colorScheme: colorScheme, useMaterial3: true),
      home: const RtcSmokeScreen(),
    );
  }
}

class RtcSmokeScreen extends StatefulWidget {
  const RtcSmokeScreen({super.key});

  @override
  State<RtcSmokeScreen> createState() => _RtcSmokeScreenState();
}

class _RtcSmokeScreenState extends State<RtcSmokeScreen> {
  final RtcSmokeConfig _config = RtcSmokeConfig.fromEnvironment();
  late final FunintRtcClient _rtc;
  final List<String> _events = <String>[];
  StreamSubscription<RtcEvent>? _eventsSubscription;
  bool _busy = false;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    _rtc = FunintRtcClient(
      config: FunintRtcConfig.dashboardProject(
        appId: _config.appId,
        appKey: _config.appKey,
        clientApiKey: _config.clientApiKey,
        signalingUrl: _config.signalingUrl,
        apiBaseUrl: _config.apiBaseUrl,
        defaultRoomId: _config.roomId,
        defaultRtcMode: _config.rtcMode,
        userIdPrefix: 'smoke',
      ),
      userId: _config.userId.trim().isEmpty ? null : _config.userId,
    );
    _eventsSubscription = _rtc.events.listen((event) {
      _appendEvent('${event.name}: ${event.data}');
      if (event.isRoomReady) {
        setState(() => _started = true);
      } else if (event.isRoomClosed) {
        setState(() => _started = false);
      }
    }, onError: (Object error) => _appendEvent('event error: $error'));

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _config.autoStart) {
        unawaited(_start());
      }
    });
  }

  @override
  void dispose() {
    _eventsSubscription?.cancel();
    unawaited(_rtc.release());
    super.dispose();
  }

  Future<void> _start() {
    if (_config.youtubeMode) {
      return _runAction(
        'start youtube voice room',
        () => _rtc.startVoiceRoomWithYoutube(
          youtubeVideoIdOrUrl: _config.youtubeVideo,
          youtubeTitle: 'Smoke test video',
        ),
      );
    }

    return _runAction('start voice room', () => _rtc.startRoom());
  }

  Future<void> _sendMessage() {
    return _runAction(
      'send message',
      () => _rtc.sendMessage(
        'RTC smoke message ${DateTime.now().toIso8601String()}',
      ),
    );
  }

  Future<void> _selectYoutube() {
    return _runAction(
      'select youtube',
      () => _rtc.selectYoutubeVideo(
        _config.youtubeVideo,
        title: 'Smoke test video',
      ),
    );
  }

  Future<void> _leave() {
    return _runAction('leave room', _rtc.leaveRoom);
  }

  Future<void> _runAction(
    String label,
    Future<Object?> Function() action,
  ) async {
    if (_busy) return;
    setState(() => _busy = true);
    _appendEvent('action: $label');

    try {
      final result = await action();
      _appendEvent('ok: $label ${result ?? ''}');
      if (label.startsWith('start')) {
        setState(() => _started = true);
      }
    } catch (error) {
      _appendEvent('error: $label $error');
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  void _appendEvent(String event) {
    if (!mounted) return;
    debugPrint('RTC_SMOKE $event');
    setState(() {
      _events.insert(0, event);
      if (_events.length > 80) {
        _events.removeLast();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('RTC Flutter Smoke')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: <Widget>[
            _ConfigCard(config: _config, userId: _rtc.userId),
            const SizedBox(height: 16),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: <Widget>[
                FilledButton.icon(
                  onPressed: _busy ? null : _start,
                  icon: const Icon(Icons.mic),
                  label: Text(_started ? 'Restart' : 'Start'),
                ),
                OutlinedButton.icon(
                  onPressed: _busy || !_started ? null : _sendMessage,
                  icon: const Icon(Icons.chat_bubble_outline),
                  label: const Text('Message'),
                ),
                OutlinedButton.icon(
                  onPressed: _busy || !_started ? null : _selectYoutube,
                  icon: const Icon(Icons.play_circle_outline),
                  label: const Text('YouTube'),
                ),
                OutlinedButton.icon(
                  onPressed: _busy || !_started ? null : _leave,
                  icon: const Icon(Icons.call_end),
                  label: const Text('Leave'),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              _busy ? 'Running...' : (_started ? 'Room started' : 'Ready'),
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            Text('Events', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 8),
            ..._events.map(
              (event) => Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(event),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ConfigCard extends StatelessWidget {
  const _ConfigCard({required this.config, required this.userId});

  final RtcSmokeConfig config;
  final String userId;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text(
              'Dashboard Project',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 10),
            _ConfigLine(label: 'App ID', value: config.appId),
            _ConfigLine(label: 'App Key', value: config.appKey),
            _ConfigLine(label: 'Room', value: config.roomId),
            _ConfigLine(label: 'User', value: userId),
            _ConfigLine(label: 'Mode', value: config.rtcMode),
            _ConfigLine(label: 'Signaling', value: config.signalingUrl),
            _ConfigLine(label: 'Auto start', value: '${config.autoStart}'),
          ],
        ),
      ),
    );
  }
}

class _ConfigLine extends StatelessWidget {
  const _ConfigLine({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          SizedBox(
            width: 86,
            child: Text(
              label,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
          Expanded(child: Text(value)),
        ],
      ),
    );
  }
}
