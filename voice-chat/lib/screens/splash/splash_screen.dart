import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/app_routes.dart';
import '../../core/app_theme.dart';
import '../../widgets/aurora_background.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _scale;
  Timer? _navigationTimer;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400))..forward();
    _scale = CurvedAnimation(parent: _controller, curve: Curves.elasticOut);
    _navigationTimer = Timer(const Duration(milliseconds: 2200), () {
      if (mounted) Navigator.pushReplacementNamed(context, AppRoutes.login);
    });
  }

  @override
  void dispose() {
    _navigationTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: AuroraBackground(
        child: Center(
          child: ScaleTransition(
            scale: _scale,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 118,
                  height: 118,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: const LinearGradient(colors: [AppColors.pink, AppColors.purple, AppColors.cyan]),
                    boxShadow: [
                      BoxShadow(color: AppColors.purple.withOpacity(.75), blurRadius: 44, spreadRadius: 5),
                    ],
                  ),
                  child: const Icon(Icons.mic_rounded, size: 62, color: Colors.white),
                ),
                const SizedBox(height: 22),
                const Text('Voice Palace', style: TextStyle(fontSize: 34, fontWeight: FontWeight.w900)),
                const SizedBox(height: 8),
                Text('Live rooms, friends, gifts and RTC', style: TextStyle(color: Colors.white.withOpacity(.72))),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
