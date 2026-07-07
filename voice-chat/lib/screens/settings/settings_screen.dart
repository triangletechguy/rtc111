import 'package:flutter/material.dart';

import '../../core/app_theme.dart';
import '../../widgets/app_input.dart';
import '../../widgets/aurora_background.dart';
import '../../widgets/glass_card.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key, this.showScaffold = true});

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
              const Expanded(child: Text('Settings', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900))),
              IconButton(onPressed: () {}, icon: const Icon(Icons.save_rounded)),
            ],
          ),
          const SizedBox(height: 14),
          const _SectionTitle('RTC Test Configuration'),
          GlassCard(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                Text('Base URL', style: TextStyle(fontWeight: FontWeight.w800)),
                SizedBox(height: 8),
                AppInput(hint: 'https://your-rtc-domain.com/api', icon: Icons.link_rounded),
                SizedBox(height: 14),
                Text('App ID', style: TextStyle(fontWeight: FontWeight.w800)),
                SizedBox(height: 8),
                AppInput(hint: 'YOUR_RTC_APP_ID', icon: Icons.apps_rounded),
                SizedBox(height: 14),
                Text('Room Token API', style: TextStyle(fontWeight: FontWeight.w800)),
                SizedBox(height: 8),
                AppInput(hint: '/rooms/{roomId}/token', icon: Icons.key_rounded),
              ],
            ),
          ),
          const SizedBox(height: 18),
          const _SectionTitle('Room Settings'),
          const _SettingTile(icon: Icons.mic_rounded, title: 'Auto open mic after taking seat', value: true),
          const _SettingTile(icon: Icons.volume_up_rounded, title: 'Speaker mode', value: true),
          const _SettingTile(icon: Icons.notifications_active_rounded, title: 'Gift notification', value: true),
          const _SettingTile(icon: Icons.shield_rounded, title: 'Safe mode / block abuse words', value: false),
          const SizedBox(height: 18),
          const _SectionTitle('App Settings'),
          const _SettingTile(icon: Icons.dark_mode_rounded, title: 'Dark theme', value: true),
          const _SettingTile(icon: Icons.language_rounded, title: 'Bangla language', value: false),
          const _SettingTile(icon: Icons.privacy_tip_rounded, title: 'Private profile', value: false),
        ],
      ),
    );

    if (!showScaffold) return content;
    return Scaffold(body: AuroraBackground(child: content));
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.title);

  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
    );
  }
}

class _SettingTile extends StatefulWidget {
  const _SettingTile({required this.icon, required this.title, required this.value});

  final IconData icon;
  final String title;
  final bool value;

  @override
  State<_SettingTile> createState() => _SettingTileState();
}

class _SettingTileState extends State<_SettingTile> {
  late bool value;

  @override
  void initState() {
    super.initState();
    value = widget.value;
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: GlassCard(
        padding: const EdgeInsets.all(14),
        radius: 18,
        opacity: .10,
        child: Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(color: Colors.white.withOpacity(.12), borderRadius: BorderRadius.circular(14)),
              child: Icon(widget.icon, color: Colors.cyanAccent),
            ),
            const SizedBox(width: 12),
            Expanded(child: Text(widget.title, style: const TextStyle(fontWeight: FontWeight.w800))),
            Switch(
              value: value,
              activeThumbColor: AppColors.green,
              onChanged: (next) => setState(() => value = next),
            ),
          ],
        ),
      ),
    );
  }
}
