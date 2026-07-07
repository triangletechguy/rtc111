abstract class RtcService {
  Future<void> initialize();
  Future<void> joinRoom({required String roomId, required String userId});
  Future<void> leaveRoom();
  Future<void> muteLocalMic(bool muted);
  Future<void> switchSeat({required int seatNumber});
  Future<void> sendMessage({required String text, required String roomId});
  Future<void> sendGift({required String giftId, required String roomId});
}
