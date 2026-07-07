import 'package:flutter/material.dart';

import '../../../models/room_model.dart';

class RoomHeader extends StatelessWidget {
  const RoomHeader({super.key, required this.room, required this.loadingRtc});

  final RoomModel room;
  final bool loadingRtc;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(10, 6, 12, 0),
      child: Row(
        children: [
          IconButton(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 34),
          ),
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(shape: BoxShape.circle, gradient: LinearGradient(colors: room.gradient)),
            child: const Icon(Icons.mic_rounded, size: 22),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(room.ownerName, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900)),
                Row(
                  children: [
                    Text('ID:${room.id.hashCode.abs()}', style: TextStyle(color: Colors.white.withOpacity(.70), fontSize: 12)),
                    const SizedBox(width: 8),
                    Icon(loadingRtc ? Icons.sync_rounded : Icons.wifi_tethering_rounded, size: 14, color: loadingRtc ? Colors.amberAccent : Colors.greenAccent),
                    const SizedBox(width: 3),
                    Text(loadingRtc ? 'connecting' : '${room.onlineCount}ms', style: TextStyle(fontSize: 12, color: loadingRtc ? Colors.amberAccent : Colors.greenAccent)),
                  ],
                ),
              ],
            ),
          ),
          _HeaderIcon(icon: Icons.shield_rounded, onTap: () {}),
          const SizedBox(width: 8),
          _HeaderIcon(icon: Icons.share_rounded, onTap: () {}),
          const SizedBox(width: 8),
          _HeaderIcon(icon: Icons.power_settings_new_rounded, onTap: () => Navigator.pop(context)),
        ],
      ),
    );
  }
}

class _HeaderIcon extends StatelessWidget {
  const _HeaderIcon({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 38,
        height: 38,
        decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white.withOpacity(.12)),
        child: Icon(icon, size: 20),
      ),
    );
  }
}
