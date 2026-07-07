import 'package:flutter/material.dart';

import '../../../models/room_model.dart';
import '../../../widgets/glass_card.dart';

class RoomCard extends StatelessWidget {
  const RoomCard({super.key, required this.room, required this.onTap});

  final RoomModel room;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(28),
      child: GlassCard(
        padding: EdgeInsets.zero,
        radius: 28,
        opacity: .10,
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(28),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [room.gradient.first.withOpacity(.50), room.gradient.last.withOpacity(.18)],
            ),
          ),
          child: Row(
            children: [
              Stack(
                clipBehavior: Clip.none,
                children: [
                  Container(
                    width: 76,
                    height: 76,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(colors: room.gradient),
                      boxShadow: [BoxShadow(color: room.gradient.last.withOpacity(.42), blurRadius: 26)],
                    ),
                    child: const Icon(Icons.mic_external_on_rounded, size: 36),
                  ),
                  Positioned(
                    right: -4,
                    bottom: 2,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: Colors.amber,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: Colors.white, width: 2),
                      ),
                      child: Text('Lv.${room.level}', style: const TextStyle(fontSize: 11, color: Colors.black, fontWeight: FontWeight.w900)),
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(child: Text(room.title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900))),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                          decoration: BoxDecoration(color: Colors.white.withOpacity(.14), borderRadius: BorderRadius.circular(999)),
                          child: Text(room.roomTag, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 7),
                    Text('Owner: ${room.ownerName}', style: TextStyle(color: Colors.white.withOpacity(.72), fontWeight: FontWeight.w600)),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        const Icon(Icons.wifi_tethering_rounded, size: 17, color: Colors.greenAccent),
                        const SizedBox(width: 5),
                        Text('${room.onlineCount} online', style: const TextStyle(fontWeight: FontWeight.w800)),
                        const SizedBox(width: 12),
                        const Icon(Icons.people_alt_rounded, size: 17, color: Colors.cyanAccent),
                        const SizedBox(width: 5),
                        const Text('12 seats', style: TextStyle(fontWeight: FontWeight.w800)),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text(room.notice, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: Colors.white.withOpacity(.62))),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
