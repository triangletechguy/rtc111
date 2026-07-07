import 'package:flutter/material.dart';

class TopBalanceBar extends StatelessWidget {
  const TopBalanceBar({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.black.withOpacity(.25),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: Colors.white.withOpacity(.12)),
      ),
      child: const Row(
        children: [
          CircleAvatar(radius: 16, backgroundColor: Colors.purple, child: Icon(Icons.person, size: 18)),
          SizedBox(width: 9),
          Text('Ashik', style: TextStyle(fontWeight: FontWeight.w900)),
          SizedBox(width: 10),
          Icon(Icons.monetization_on_rounded, color: Colors.amber, size: 18),
          SizedBox(width: 4),
          Text('8,920', style: TextStyle(fontWeight: FontWeight.w800)),
        ],
      ),
    );
  }
}
