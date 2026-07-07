import 'dart:async';

import 'rtc_config.dart';
import 'rtc_service.dart';

class MockRtcService implements RtcService {
  MockRtcService({this.config = RtcConfig.fromEnvironment});

  final RtcConfig config;
  bool _initialized = false;

  @override
  Future<void> initialize() async {
    await Future<void>.delayed(const Duration(milliseconds: 350));
    _initialized = true;
  }

  @override
  Future<void> joinRoom({required String roomId, required String userId}) async {
    if (!_initialized) await initialize();
    await Future<void>.delayed(const Duration(milliseconds: 400));
  }

  @override
  Future<void> leaveRoom() async {
    await Future<void>.delayed(const Duration(milliseconds: 120));
  }

  @override
  Future<void> muteLocalMic(bool muted) async {
    await Future<void>.delayed(const Duration(milliseconds: 100));
  }

  @override
  Future<void> switchSeat({required int seatNumber}) async {
    await Future<void>.delayed(const Duration(milliseconds: 120));
  }

  @override
  Future<void> sendMessage({required String text, required String roomId}) async {
    await Future<void>.delayed(const Duration(milliseconds: 120));
  }

  @override
  Future<void> sendGift({required String giftId, required String roomId}) async {
    await Future<void>.delayed(const Duration(milliseconds: 250));
  }
}
