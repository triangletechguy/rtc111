import 'package:flutter/material.dart';

import '../../core/mock_data.dart';
import '../../models/chat_message.dart';
import '../../models/room_model.dart';
import '../../models/seat_model.dart';
import '../../services/rtc/funint_voice_rtc_service.dart';
import '../../services/rtc/rtc_service.dart';
import '../../widgets/aurora_background.dart';
import 'widgets/chat_feed.dart';
import 'widgets/room_bottom_bar.dart';
import 'widgets/room_header.dart';
import 'widgets/seat_grid.dart';

class VoiceRoomScreen extends StatefulWidget {
  const VoiceRoomScreen({super.key});

  @override
  State<VoiceRoomScreen> createState() => _VoiceRoomScreenState();
}

class _VoiceRoomScreenState extends State<VoiceRoomScreen> {
  final RtcService _rtc = FunintVoiceRtcService();
  final String _userId = 'voice-chat-${DateTime.now().millisecondsSinceEpoch}';
  late List<SeatModel> _seats;
  late List<ChatMessage> _messages;
  bool _micMuted = false;
  bool _loadingRtc = true;
  String? _roomId;

  RoomModel get _room {
    final allRooms = [...popularRooms, ...myRooms];
    return allRooms.firstWhere(
      (room) => room.id == _roomId,
      orElse: () => popularRooms.first,
    );
  }

  @override
  void initState() {
    super.initState();
    _seats = initialSeats();
    _messages = List.of(starterMessages);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_roomId == null) {
      _roomId = ModalRoute.of(context)?.settings.arguments as String? ?? popularRooms.first.id;
      _joinRtcRoom();
    }
  }

  Future<void> _joinRtcRoom() async {
    setState(() => _loadingRtc = true);
    try {
      await _rtc.initialize();
      await _rtc.joinRoom(roomId: _roomId!, userId: _userId);
      if (!mounted) return;
      setState(() {
        _loadingRtc = false;
        _messages = [
          ..._messages,
          const ChatMessage(
            sender: 'RTC',
            message: 'Live RTC voice room connected.',
            isSystem: true,
          ),
        ];
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loadingRtc = false;
        _messages = [
          ..._messages,
          ChatMessage(
            sender: 'RTC',
            message: 'RTC connection failed: $error',
            isSystem: true,
          ),
        ];
      });
    }
  }

  Future<void> _toggleMic() async {
    final next = !_micMuted;
    await _rtc.muteLocalMic(next);
    setState(() {
      _micMuted = next;
      _messages = [
        ..._messages,
        ChatMessage(sender: 'Me', message: next ? 'muted microphone' : 'opened microphone'),
      ];
    });
  }

  Future<void> _takeSeat(SeatModel seat) async {
    if (seat.isLocked) {
      setState(() {
        _messages = [..._messages, ChatMessage(sender: 'System', message: 'Seat No.${seat.number} is locked.', isSystem: true)];
      });
      return;
    }

    setState(() {
      _seats = _seats.map((s) {
        if (s.userName == 'Me') return s.copyWith(clearUser: true, isSpeaking: false);
        if (s.number == seat.number) return s.copyWith(userName: 'Me', level: 1, isSpeaking: true);
        return s;
      }).toList();
      _messages = [..._messages, ChatMessage(sender: 'Me', message: 'took seat No.${seat.number}')];
    });
    await _rtc.switchSeat(seatNumber: seat.number);
  }

  Future<void> _sendGift() async {
    await _rtc.sendGift(giftId: 'royal_gift', roomId: _room.id);
    setState(() {
      _messages = [..._messages, const ChatMessage(sender: 'Me', message: 'sent Royal Gift 🎁')];
    });
  }

  Future<void> _sendQuickMessage() async {
    const text = 'Hello everyone 👋';
    await _rtc.sendMessage(text: text, roomId: _room.id);
    setState(() {
      _messages = [..._messages, const ChatMessage(sender: 'Me', message: text)];
    });
  }

  @override
  void dispose() {
    _rtc.leaveRoom();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) _rtc.leaveRoom();
      },
      child: Scaffold(
        extendBody: true,
        body: AuroraBackground(
          child: SafeArea(
            child: Column(
              children: [
                RoomHeader(room: _room, loadingRtc: _loadingRtc),
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 10),
                    child: Column(
                      children: [
                        const SizedBox(height: 12),
                        _HostStage(room: _room),
                        const SizedBox(height: 20),
                        SeatGrid(seats: _seats, onSeatTap: _takeSeat),
                        const SizedBox(height: 16),
                        ChatFeed(messages: _messages),
                      ],
                    ),
                  ),
                ),
                RoomBottomBar(
                  micMuted: _micMuted,
                  onMicTap: _toggleMic,
                  onGiftTap: _sendGift,
                  onMessageTap: _sendQuickMessage,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _HostStage extends StatelessWidget {
  const _HostStage({required this.room});

  final RoomModel room;

  @override
  Widget build(BuildContext context) {
    return Stack(
      alignment: Alignment.center,
      children: [
        Container(
          width: 250,
          height: 156,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(90),
            gradient: RadialGradient(colors: [room.gradient.last.withOpacity(.65), Colors.transparent]),
          ),
        ),
        Column(
          children: [
            Container(
              width: 124,
              height: 124,
              padding: const EdgeInsets.all(5),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: LinearGradient(colors: room.gradient),
                boxShadow: [BoxShadow(color: room.gradient.last.withOpacity(.60), blurRadius: 38)],
              ),
              child: Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.black.withOpacity(.35),
                  border: Border.all(color: Colors.white.withOpacity(.35)),
                ),
                child: const Icon(Icons.person_rounded, color: Colors.white, size: 62),
              ),
            ),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 6),
              decoration: BoxDecoration(color: Colors.black.withOpacity(.28), borderRadius: BorderRadius.circular(999)),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.verified_rounded, color: Colors.cyanAccent, size: 18),
                  const SizedBox(width: 6),
                  Text(room.ownerName, style: const TextStyle(fontWeight: FontWeight.w900)),
                  const SizedBox(width: 7),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                    decoration: BoxDecoration(color: Colors.amber, borderRadius: BorderRadius.circular(999)),
                    child: Text('Lv.${room.level}', style: const TextStyle(color: Colors.black, fontSize: 11, fontWeight: FontWeight.w900)),
                  ),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }
}
