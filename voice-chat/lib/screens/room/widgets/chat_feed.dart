import 'package:flutter/material.dart';

import '../../../models/chat_message.dart';
import '../../../widgets/glass_card.dart';

class ChatFeed extends StatelessWidget {
  const ChatFeed({super.key, required this.messages});

  final List<ChatMessage> messages;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (final msg in messages.take(7))
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: GlassCard(
              radius: 14,
              opacity: msg.isSystem ? .16 : .10,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(msg.isSystem ? Icons.campaign_rounded : Icons.chat_bubble_rounded, size: 17, color: msg.isSystem ? Colors.greenAccent : Colors.white70),
                  const SizedBox(width: 8),
                  Expanded(
                    child: RichText(
                      text: TextSpan(
                        style: const TextStyle(color: Colors.white, height: 1.25),
                        children: [
                          TextSpan(text: '${msg.sender}: ', style: TextStyle(fontWeight: FontWeight.w900, color: msg.isSystem ? Colors.greenAccent : Colors.cyanAccent)),
                          TextSpan(text: msg.message, style: TextStyle(color: Colors.white.withOpacity(.84))),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
