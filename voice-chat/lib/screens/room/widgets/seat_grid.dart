import 'package:flutter/material.dart';

import '../../../core/app_theme.dart';
import '../../../models/seat_model.dart';

class SeatGrid extends StatelessWidget {
  const SeatGrid({super.key, required this.seats, required this.onSeatTap});

  final List<SeatModel> seats;
  final ValueChanged<SeatModel> onSeatTap;

  @override
  Widget build(BuildContext context) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: seats.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 4,
        crossAxisSpacing: 12,
        mainAxisSpacing: 18,
        childAspectRatio: .76,
      ),
      itemBuilder: (context, index) {
        return SeatItem(seat: seats[index], onTap: () => onSeatTap(seats[index]));
      },
    );
  }
}

class SeatItem extends StatelessWidget {
  const SeatItem({super.key, required this.seat, required this.onTap});

  final SeatModel seat;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final hasUser = seat.hasUser;
    final bg = seat.isLocked
        ? Colors.white.withOpacity(.12)
        : hasUser
            ? AppColors.purple.withOpacity(.38)
            : Colors.white.withOpacity(.16);
    final borderColor = seat.isSpeaking ? Colors.greenAccent.withOpacity(.90) : Colors.white.withOpacity(.18);

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          AnimatedContainer(
            duration: const Duration(milliseconds: 220),
            width: 68,
            height: 68,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: bg,
              border: Border.all(color: borderColor, width: seat.isSpeaking ? 3 : 1.5),
              boxShadow: seat.isSpeaking
                  ? [BoxShadow(color: Colors.greenAccent.withOpacity(.45), blurRadius: 18, spreadRadius: 2)]
                  : null,
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                if (seat.isLocked)
                  const Icon(Icons.lock_rounded, color: Colors.white70, size: 27)
                else if (hasUser)
                  const Icon(Icons.person_rounded, color: Colors.white, size: 38)
                else
                  const Icon(Icons.mic_rounded, color: Colors.white70, size: 30),
                if (hasUser && seat.level != null)
                  Positioned(
                    right: 2,
                    bottom: 2,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                      decoration: BoxDecoration(color: Colors.amber, borderRadius: BorderRadius.circular(999)),
                      child: Text('L${seat.level}', style: const TextStyle(color: Colors.black, fontSize: 9, fontWeight: FontWeight.w900)),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 7),
          Text(
            hasUser ? seat.userName! : 'No.${seat.number}',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: hasUser ? Colors.white : Colors.white70, fontWeight: FontWeight.w700),
          ),
        ],
      ),
    );
  }
}
