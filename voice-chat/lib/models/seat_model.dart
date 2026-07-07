class SeatModel {
  const SeatModel({
    required this.number,
    this.userName,
    this.level,
    this.isLocked = false,
    this.isMuted = false,
    this.isSpeaking = false,
    this.isHost = false,
  });

  final int number;
  final String? userName;
  final int? level;
  final bool isLocked;
  final bool isMuted;
  final bool isSpeaking;
  final bool isHost;

  bool get hasUser => userName != null;

  SeatModel copyWith({
    String? userName,
    int? level,
    bool? isLocked,
    bool? isMuted,
    bool? isSpeaking,
    bool? isHost,
    bool clearUser = false,
  }) {
    return SeatModel(
      number: number,
      userName: clearUser ? null : userName ?? this.userName,
      level: clearUser ? null : level ?? this.level,
      isLocked: isLocked ?? this.isLocked,
      isMuted: isMuted ?? this.isMuted,
      isSpeaking: isSpeaking ?? this.isSpeaking,
      isHost: isHost ?? this.isHost,
    );
  }
}
