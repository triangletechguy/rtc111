import 'package:flutter/material.dart';

import '../../core/app_routes.dart';
import '../../core/mock_data.dart';
import '../../widgets/app_bottom_nav.dart';
import '../../widgets/aurora_background.dart';
import '../../widgets/glass_card.dart';
import '../profile/profile_screen.dart';
import '../settings/settings_screen.dart';
import '../wallet/wallet_screen.dart';
import 'widgets/room_card.dart';
import 'widgets/top_balance_bar.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with SingleTickerProviderStateMixin {
  int _bottomIndex = 0;
  late final TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this, initialIndex: 1);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  void _openRoom(String roomId) {
    Navigator.pushNamed(context, AppRoutes.room, arguments: roomId);
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      _RoomsPage(tabController: _tabController, onRoomTap: _openRoom),
      const WalletScreen(showScaffold: false),
      const ProfileScreen(showScaffold: false),
      const SettingsScreen(showScaffold: false),
    ];

    return Scaffold(
      extendBody: true,
      body: AuroraBackground(
        child: IndexedStack(index: _bottomIndex, children: pages),
      ),
      bottomNavigationBar: AppBottomNav(
        currentIndex: _bottomIndex,
        onTap: (index) => setState(() => _bottomIndex = index),
      ),
    );
  }
}

class _RoomsPage extends StatelessWidget {
  const _RoomsPage({required this.tabController, required this.onRoomTap});

  final TabController tabController;
  final ValueChanged<String> onRoomTap;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      bottom: false,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 12, 18, 0),
            child: Row(
              children: [
                const TopBalanceBar(),
                const Spacer(),
                _CircleIcon(icon: Icons.search_rounded, onTap: () {}),
                const SizedBox(width: 10),
                _CircleIcon(icon: Icons.notifications_rounded, onTap: () {}),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 22, 18, 0),
            child: Row(
              children: [
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Live Voice Rooms', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900)),
                      SizedBox(height: 4),
                      Text('Find rooms, take seats, test RTC', style: TextStyle(color: Colors.white70)),
                    ],
                  ),
                ),
                Container(
                  height: 46,
                  width: 46,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white.withOpacity(.20)),
                    gradient: const LinearGradient(colors: [Colors.pinkAccent, Colors.deepPurpleAccent]),
                  ),
                  child: const Icon(Icons.add_rounded),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 22, 18, 0),
            child: GlassCard(
              padding: const EdgeInsets.all(6),
              radius: 18,
              opacity: .08,
              child: TabBar(
                controller: tabController,
                indicatorSize: TabBarIndicatorSize.tab,
                dividerColor: Colors.transparent,
                labelColor: Colors.white,
                unselectedLabelColor: Colors.white60,
                indicator: BoxDecoration(
                  color: Colors.white.withOpacity(.18),
                  borderRadius: BorderRadius.circular(14),
                ),
                tabs: const [
                  Tab(text: 'Mine'),
                  Tab(text: 'Popular'),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          Expanded(
            child: TabBarView(
              controller: tabController,
              children: [
                _RoomList(rooms: myRooms, onTap: onRoomTap),
                _RoomList(rooms: popularRooms, onTap: onRoomTap),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _RoomList extends StatelessWidget {
  const _RoomList({required this.rooms, required this.onTap});

  final List rooms;
  final ValueChanged<String> onTap;

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(18, 4, 18, 112),
      itemBuilder: (context, index) {
        final room = rooms[index];
        return RoomCard(room: room, onTap: () => onTap(room.id));
      },
      separatorBuilder: (_, __) => const SizedBox(height: 14),
      itemCount: rooms.length,
    );
  }
}

class _CircleIcon extends StatelessWidget {
  const _CircleIcon({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 44,
        height: 44,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withOpacity(.12),
          border: Border.all(color: Colors.white.withOpacity(.12)),
        ),
        child: Icon(icon, color: Colors.white),
      ),
    );
  }
}
