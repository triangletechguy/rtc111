import 'package:flutter/material.dart';

import '../../core/app_theme.dart';
import '../../widgets/aurora_background.dart';
import '../../widgets/glass_card.dart';

class WalletScreen extends StatelessWidget {
  const WalletScreen({super.key, this.showScaffold = true});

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
              const Expanded(child: Text('Wallet', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900))),
              IconButton(onPressed: () {}, icon: const Icon(Icons.receipt_long_rounded)),
            ],
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(22),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(28),
              gradient: const LinearGradient(colors: [AppColors.pink, AppColors.purple, AppColors.cyan]),
              boxShadow: [BoxShadow(color: AppColors.purple.withOpacity(.40), blurRadius: 30, offset: const Offset(0, 18))],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Available Coins', style: TextStyle(color: Colors.white.withOpacity(.78), fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                const Text('8,920', style: TextStyle(fontSize: 42, fontWeight: FontWeight.w900)),
                const SizedBox(height: 16),
                Row(
                  children: [
                    _WalletAction(label: 'Recharge', icon: Icons.add_card_rounded, onTap: () {}),
                    const SizedBox(width: 10),
                    _WalletAction(label: 'Send', icon: Icons.send_rounded, onTap: () {}),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          const Text('Recharge Packages', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900)),
          const SizedBox(height: 12),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: const [
              _CoinPack(coins: '1,000', price: '\$1.99'),
              _CoinPack(coins: '5,500', price: '\$9.99'),
              _CoinPack(coins: '12,000', price: '\$19.99'),
              _CoinPack(coins: '30,000', price: '\$49.99'),
            ],
          ),
          const SizedBox(height: 18),
          const _Transaction(title: 'Royal Gift', amount: '-520 coins', status: 'Sent'),
          const _Transaction(title: 'Wallet Recharge', amount: '+5,500 coins', status: 'Success'),
          const _Transaction(title: 'Seat Game', amount: '-120 coins', status: 'Played'),
        ],
      ),
    );

    if (!showScaffold) return content;
    return Scaffold(body: AuroraBackground(child: content));
  }
}

class _WalletAction extends StatelessWidget {
  const _WalletAction({required this.label, required this.icon, required this.onTap});

  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          height: 48,
          decoration: BoxDecoration(color: Colors.white.withOpacity(.20), borderRadius: BorderRadius.circular(16)),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [Icon(icon), const SizedBox(width: 8), Text(label, style: const TextStyle(fontWeight: FontWeight.w900))],
          ),
        ),
      ),
    );
  }
}

class _CoinPack extends StatelessWidget {
  const _CoinPack({required this.coins, required this.price});

  final String coins;
  final String price;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: (MediaQuery.sizeOf(context).width - 48) / 2,
      child: GlassCard(
        radius: 20,
        opacity: .10,
        child: Column(
          children: [
            const Icon(Icons.monetization_on_rounded, color: Colors.amber, size: 34),
            const SizedBox(height: 8),
            Text(coins, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900)),
            const SizedBox(height: 5),
            Text(price, style: TextStyle(color: Colors.white.withOpacity(.68))),
          ],
        ),
      ),
    );
  }
}

class _Transaction extends StatelessWidget {
  const _Transaction({required this.title, required this.amount, required this.status});

  final String title;
  final String amount;
  final String status;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: GlassCard(
        radius: 18,
        opacity: .10,
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            const CircleAvatar(backgroundColor: AppColors.whiteGlass, child: Icon(Icons.receipt_long_rounded)),
            const SizedBox(width: 12),
            Expanded(child: Text(title, style: const TextStyle(fontWeight: FontWeight.w900))),
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [Text(amount, style: const TextStyle(fontWeight: FontWeight.w900)), Text(status, style: const TextStyle(color: Colors.greenAccent, fontSize: 12))]),
          ],
        ),
      ),
    );
  }
}
