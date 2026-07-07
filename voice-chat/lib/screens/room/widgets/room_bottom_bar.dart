import 'package:flutter/material.dart';

import '../../../core/app_theme.dart';

class RoomBottomBar extends StatelessWidget {
  const RoomBottomBar({
    super.key,
    required this.micMuted,
    required this.onMicTap,
    required this.onGiftTap,
    required this.onMessageTap,
  });

  final bool micMuted;
  final VoidCallback onMicTap;
  final VoidCallback onGiftTap;
  final VoidCallback onMessageTap;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
        child: Row(
          children: [
            _RoundAction(icon: Icons.volume_up_rounded, onTap: () {}),
            const SizedBox(width: 10),
            _RoundAction(icon: micMuted ? Icons.mic_off_rounded : Icons.mic_rounded, active: !micMuted, onTap: onMicTap),
            const SizedBox(width: 10),
            _RoundAction(icon: Icons.chat_bubble_outline_rounded, onTap: onMessageTap),
            const SizedBox(width: 10),
            _RoundAction(icon: Icons.emoji_emotions_outlined, onTap: () {}),
            const Spacer(),
            _GiftButton(onTap: onGiftTap),
            const SizedBox(width: 10),
            _RoundAction(icon: Icons.grid_view_rounded, hasDot: true, onTap: () {}),
          ],
        ),
      ),
    );
  }
}

class _RoundAction extends StatelessWidget {
  const _RoundAction({required this.icon, required this.onTap, this.active = false, this.hasDot = false});

  final IconData icon;
  final VoidCallback onTap;
  final bool active;
  final bool hasDot;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: active ? AppColors.green.withOpacity(.28) : Colors.black.withOpacity(.30),
              border: Border.all(color: Colors.white.withOpacity(.14)),
            ),
            child: Icon(icon, color: Colors.white),
          ),
          if (hasDot)
            Positioned(
              top: -2,
              right: -2,
              child: Container(width: 10, height: 10, decoration: const BoxDecoration(color: Colors.redAccent, shape: BoxShape.circle)),
            ),
        ],
      ),
    );
  }
}

class _GiftButton extends StatelessWidget {
  const _GiftButton({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 62,
        height: 62,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: const LinearGradient(colors: [AppColors.amber, AppColors.pink, AppColors.purple]),
          boxShadow: [BoxShadow(color: AppColors.pink.withOpacity(.45), blurRadius: 20, offset: const Offset(0, 10))],
        ),
        child: const Icon(Icons.card_giftcard_rounded, color: Colors.white, size: 32),
      ),
    );
  }
}
