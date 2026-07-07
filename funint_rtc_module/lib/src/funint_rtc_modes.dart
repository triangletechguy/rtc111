class FunintRtcMode {
  const FunintRtcMode._();

  static const voice = 'voice';
  static const voiceRoom = voice;
  static const voiceCall = 'voice_call';
  static const videoCall = 'video_call';
  static const groupVoice = 'group_voice';
  static const groupVideo = 'group_video';
  static const soloLive = 'solo_live';
  static const soloVideoLive = soloLive;
  static const livePk = 'live_pk';
  static const screenShare = 'screen_share';
  static const youtube = 'youtube';
  static const youtubeVoiceRoom = youtube;
  static const voiceRoomWithYoutube = youtube;

  static String normalize(String rtcMode) {
    final normalized = rtcMode.trim().toLowerCase().replaceAll('-', '_');
    switch (normalized) {
      case 'audio':
      case 'audio_room':
      case 'normal_audio':
      case 'normal_audio_room':
      case 'voice_room':
      case 'music':
      case 'music_room':
        return voice;
      case 'one_to_one_audio':
      case 'one_to_one_audio_room':
      case 'one_to_one_voice':
      case 'one_to_one_voice_call':
      case 'one_to_one_voice_room':
        return voiceCall;
      case 'group_audio':
      case 'group_audio_room':
      case 'group_voice_room':
      case 'group_voice_chat':
        return groupVoice;
      case 'one_to_one_video':
      case 'one_to_one_video_call':
      case 'one_to_one_video_room':
        return videoCall;
      case 'group_video_room':
      case 'group_video_chat':
        return groupVideo;
      case 'solo_video_live':
      case 'solo_live_room':
        return soloLive;
      case 'live_pk_room':
      case 'pk':
        return livePk;
      case 'screen':
      case 'screenshare':
      case 'screen_sharing':
        return screenShare;
      case 'youtube_room':
      case 'youtube_audio':
      case 'youtube_audio_room':
      case 'youtube_music':
      case 'youtube_music_room':
      case 'youtube_voice':
      case 'youtube_voice_room':
      case 'voice_youtube_room':
      case 'voice_room_with_youtube':
      case 'youtube_watch_party':
      case 'shared_youtube_voice_room':
        return youtube;
      default:
        return normalized;
    }
  }
}

class FunintRtcRole {
  const FunintRtcRole._();

  static const publisher = 'publisher';
  static const subscriber = 'subscriber';
  static const moderator = 'moderator';
}

class FunintRtcPermissions {
  const FunintRtcPermissions._();

  static const join = 'join';
  static const publishAudio = 'publish_audio';
  static const publishVideo = 'publish_video';
  static const screenShare = 'screen_share';
  static const chat = 'chat';
  static const signal = 'signal';
  static const moderate = 'moderate';
  static const youtubeControl = 'youtube_control';

  static const voice = [join, publishAudio, chat, signal];
  static const youtube = [join, publishAudio, chat, signal, youtubeControl];
  static const video = [join, publishAudio, publishVideo, chat, signal];
  static const screenShareRoom = [
    join,
    publishAudio,
    publishVideo,
    screenShare,
    chat,
    signal,
  ];
  static const moderator = [
    join,
    publishAudio,
    publishVideo,
    chat,
    signal,
    moderate,
  ];

  static List<String> forMode(String rtcMode, {bool moderator = false}) {
    if (moderator) return List<String>.of(FunintRtcPermissions.moderator);

    switch (FunintRtcMode.normalize(rtcMode)) {
      case FunintRtcMode.voice:
      case FunintRtcMode.voiceCall:
      case FunintRtcMode.groupVoice:
        return List<String>.of(voice);
      case FunintRtcMode.youtube:
        return List<String>.of(youtube);
      case FunintRtcMode.screenShare:
        return List<String>.of(screenShareRoom);
      default:
        return List<String>.of(video);
    }
  }
}
