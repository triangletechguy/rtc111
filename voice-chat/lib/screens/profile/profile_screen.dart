import 'package:flutter/material.dart';

import '../../core/app_theme.dart';
import '../../widgets/aurora_background.dart';
import '../../widgets/glass_card.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key, this.showScaffold = true});

  final bool showScaffold;

  @override
  Widget build(BuildContext context) {
    final content = SafeArea(
      bottom: false,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 112),
        children: [
          Row(
            children: [
              if (showScaffold)
                IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.arrow_back_ios_new_rounded)),
              const Expanded(child: Text('Profile', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900))),
              IconButton(onPressed: () {}, icon: const Icon(Icons.edit_rounded)),
            ],
          ),
          const SizedBox(height: 14),
          GlassCard(
            padding: const EdgeInsets.all(22),
            child: Column(
              children: [
                Container(
                  width: 112,
                  height: 112,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: const LinearGradient(colors: [AppColors.pink, AppColors.purple, AppColors.cyan]),
                    boxShadow: [BoxShadow(color: AppColors.purple.withOpacity(.45), blurRadius: 30)],
                  ),
                  child: const Icon(Icons.person_rounded, size: 68),
                ),
                const SizedBox(height: 16),
                const Text('Ashik E Razzaque', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
                const SizedBox(height: 5),
                Text('ID:18302931 • Bangladesh', style: TextStyle(color: Colors.white.withOpacity(.68))),
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: const [
                    _ProfileStat(label: 'Level', value: 'Lv.4'),
                    _ProfileStat(label: 'Followers', value: '12.5K'),
                    _ProfileStat(label: 'Rooms', value: '8'),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const _ProfileMenu(icon: Icons.workspace_premium_rounded, title: 'VIP Center', subtitle: 'Badge, frame and premium profile'),
          const _ProfileMenu(icon: Icons.card_giftcard_rounded, title: 'My Gifts', subtitle: 'Gift history and collection'),
          const _ProfileMenu(icon: Icons.groups_rounded, title: 'Agency / Host', subtitle: 'Host application and income'),
          const _ProfileMenu(icon: Icons.security_rounded, title: 'Account Security', subtitle: 'Password, phone and login devices'),
        ],
      ),
    );

    if (!showScaffold) return content;
    return Scaffold(body: AuroraBackground(child: content));
  }
}

class _ProfileStat extends StatelessWidget {
  const _ProfileStat({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(value, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
        const SizedBox(height: 4),
        Text(label, style: TextStyle(color: Colors.white.withOpacity(.62), fontSize: 12)),
      ],
    );
  }
}

class _ProfileMenu extends StatelessWidget {
  const _ProfileMenu({required this.icon, required this.title, required this.subtitle});

  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: GlassCard(
        padding: const EdgeInsets.all(14),
        radius: 18,
        opacity: .10,
        child: Row(
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(color: Colors.white.withOpacity(.12), borderRadius: BorderRadius.circular(14)),
              child: Icon(icon, color: Colors.cyanAccent),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontWeight: FontWeight.w900)),
                  const SizedBox(height: 3),
                  Text(subtitle, style: TextStyle(color: Colors.white.withOpacity(.58), fontSize: 12)),
                ],
              ),
            ),
            const Icon(Icons.chevron_right_rounded),
          ],
        ),
      ),
    );
  }
}
