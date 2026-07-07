class ChatMessage {
  const ChatMessage({
    required this.sender,
    required this.message,
    this.isSystem = false,
  });

  final String sender;
  final String message;
  final bool isSystem;
}
