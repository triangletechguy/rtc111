import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../core/app_theme.dart';

class AuroraBackground extends StatelessWidget {
  const AuroraBackground({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [AppColors.deepBlue, AppColors.royal, AppColors.navy],
        ),
      ),
      child: Stack(
        children: [
          const Positioned(top: -110, right: -80, child: _GlowBall(size: 260, color: AppColors.cyan)),
          const Positioned(top: 150, left: -110, child: _GlowBall(size: 280, color: AppColors.pink)),
          const Positioned(bottom: 30, right: -90, child: _GlowBall(size: 240, color: AppColors.purple)),
          Positioned.fill(child: CustomPaint(painter: _StarsPainter())),
          child,
        ],
      ),
    );
  }
}

class _GlowBall extends StatelessWidget {
  const _GlowBall({required this.size, required this.color});

  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: color.withOpacity(.18),
        boxShadow: [
          BoxShadow(color: color.withOpacity(.28), blurRadius: 110, spreadRadius: 30),
        ],
      ),
    );
  }
}

class _StarsPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = Colors.white.withOpacity(.18);
    final random = math.Random(7);
    for (var i = 0; i < 65; i++) {
      final dx = random.nextDouble() * size.width;
      final dy = random.nextDouble() * size.height;
      final radius = .8 + random.nextDouble() * 1.8;
      canvas.drawCircle(Offset(dx, dy), radius, paint);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
