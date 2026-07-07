import 'package:rtc_flutter_sdk/rtc_flutter_sdk.dart';

enum FunintRtcActivityType {
  message,
  emoji,
  game,
  comment,
  gift,
  like,
  share,
  audio,
  error,
  status,
}

class FunintRtcActivity {
  const FunintRtcActivity({
    required this.type,
    required this.text,
    required this.event,
  });

  factory FunintRtcActivity.fromEvent(RtcEvent event) {
    return mapRtcActivity(event) ??
        FunintRtcActivity(
          type: FunintRtcActivityType.status,
          text: 'RTC event: ${event.name}',
          event: event,
        );
  }

  final FunintRtcActivityType type;
  final String text;
  final RtcEvent event;
}

FunintRtcActivity? mapRtcActivity(RtcEvent event) {
  switch (event.name) {
    case 'messageReceived':
      final message = _asStringMap(event.data['message']);
      final kind = _payloadKind(message);
      final text = _payloadText(message) ?? 'Received';
      if (kind == 'emoji' || kind == 'reaction' || _looksLikeEmojiOnly(text)) {
        return FunintRtcActivity(
          type: FunintRtcActivityType.emoji,
          text: 'Emoji: ${_payloadField(message, const ['emoji']) ?? text}',
          event: event,
        );
      }
      if (kind == 'game' || _looksLikeGameInvite(text)) {
        return FunintRtcActivity(
          type: FunintRtcActivityType.game,
          text: 'Game: $text',
          event: event,
        );
      }
      return FunintRtcActivity(
        type: FunintRtcActivityType.message,
        text: 'Message: $text',
        event: event,
      );
    case 'commentReceived':
      return FunintRtcActivity(
        type: FunintRtcActivityType.comment,
        text: 'Comment: ${_payloadText(event.data['comment']) ?? 'Received'}',
        event: event,
      );
    case 'giftReceived':
      return FunintRtcActivity(
        type: FunintRtcActivityType.gift,
        text: 'Gift: ${_payloadText(event.data['gift']) ?? 'Received'}',
        event: event,
      );
    case 'roomLiked':
      return FunintRtcActivity(
        type: FunintRtcActivityType.like,
        text: 'Room liked.',
        event: event,
      );
    case 'roomShared':
      return FunintRtcActivity(
        type: FunintRtcActivityType.share,
        text:
            'Room shared: ${_payloadField(event.data, const ['target']) ?? 'app'}',
        event: event,
      );
    case 'localAudioMuted':
      return FunintRtcActivity(
        type: FunintRtcActivityType.audio,
        text: event.data['muted'] == true
            ? 'Microphone muted.'
            : 'Microphone live.',
        event: event,
      );
    case 'messageError':
      return FunintRtcActivity(
        type: FunintRtcActivityType.error,
        text: 'Message error: ${_payloadText(event.data) ?? 'Failed'}',
        event: event,
      );
    case 'messageBlocked':
      return FunintRtcActivity(
        type: FunintRtcActivityType.error,
        text: 'Message blocked: ${_payloadText(event.data) ?? 'Not allowed'}',
        event: event,
      );
    default:
      return null;
  }
}

Map<String, dynamic> _asStringMap(Object? value) {
  if (value is Map) {
    return value.map((key, value) => MapEntry(key.toString(), value));
  }
  return const <String, dynamic>{};
}

String? _payloadKind(Object? value) {
  final kind = _payloadField(value, const ['kind', 'type']);
  return kind?.toLowerCase();
}

String? _payloadText(Object? value) {
  if (value is String && value.trim().isNotEmpty) return value.trim();
  return _payloadField(value, const [
    'text',
    'message',
    'content',
    'caption',
    'name',
    'reason',
    'error',
  ]);
}

String? _payloadField(Object? value, List<String> keys) {
  final map = _asStringMap(value);
  final direct = _firstTextForKeys(map, keys);
  if (direct != null) return direct;

  for (final key in const ['metadata', 'data', 'payload', 'extra']) {
    final nested = _firstTextForKeys(_asStringMap(map[key]), keys);
    if (nested != null) return nested;
  }

  return null;
}

String? _firstTextForKeys(Map<String, dynamic> map, List<String> keys) {
  for (final key in keys) {
    final text = map[key]?.toString().trim();
    if (text?.isNotEmpty == true) return text;
  }
  return null;
}

bool _looksLikeEmojiOnly(String text) {
  final trimmed = text.trim();
  if (const {'<3', '</3', ':)', ':-)', ':D', ':-D'}.contains(trimmed)) {
    return true;
  }
  if (trimmed.isEmpty || trimmed.length > 8) return false;
  return !RegExp(r'[A-Za-z0-9]').hasMatch(trimmed);
}

bool _looksLikeGameInvite(String text) {
  return text.toLowerCase().contains('game invite');
}
