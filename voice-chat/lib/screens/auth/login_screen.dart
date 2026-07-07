import 'package:flutter/material.dart';

import '../../core/app_routes.dart';
import '../../core/app_theme.dart';
import '../../widgets/app_input.dart';
import '../../widgets/aurora_background.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/primary_button.dart';

class LoginScreen extends StatelessWidget {
  const LoginScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: AuroraBackground(
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(22),
              child: Column(
                children: [
                  const _LoginLogo(),
                  const SizedBox(height: 26),
                  const Text('Welcome Back', style: TextStyle(fontSize: 31, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 8),
                  Text('Login and enter your voice room world', style: TextStyle(color: Colors.white.withOpacity(.70))),
                  const SizedBox(height: 28),
                  GlassCard(
                    padding: const EdgeInsets.all(22),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Phone or Email', style: TextStyle(fontWeight: FontWeight.w800)),
                        const SizedBox(height: 10),
                        const AppInput(hint: 'Enter phone or email', icon: Icons.person_outline_rounded),
                        const SizedBox(height: 18),
                        const Text('Password', style: TextStyle(fontWeight: FontWeight.w800)),
                        const SizedBox(height: 10),
                        const AppInput(hint: 'Enter password', icon: Icons.lock_outline_rounded, obscure: true),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            const Icon(Icons.check_circle_rounded, color: AppColors.green, size: 20),
                            const SizedBox(width: 8),
                            Text('Remember me', style: TextStyle(color: Colors.white.withOpacity(.74))),
                            const Spacer(),
                            Text('Forgot?', style: TextStyle(color: Colors.cyanAccent.withOpacity(.9), fontWeight: FontWeight.w700)),
                          ],
                        ),
                        const SizedBox(height: 22),
                        PrimaryButton(
                          text: 'Login',
                          icon: Icons.login_rounded,
                          onPressed: () => Navigator.pushReplacementNamed(context, AppRoutes.home),
                        ),
                        const SizedBox(height: 18),
                        Row(
                          children: [
                            Expanded(child: Divider(color: Colors.white.withOpacity(.18))),
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 12),
                              child: Text('or', style: TextStyle(color: Colors.white.withOpacity(.56))),
                            ),
                            Expanded(child: Divider(color: Colors.white.withOpacity(.18))),
                          ],
                        ),
                        const SizedBox(height: 18),
                        Row(
                          children: [
                            Expanded(child: _SocialButton(label: 'Google', icon: Icons.g_mobiledata_rounded, onTap: () {})),
                            const SizedBox(width: 12),
                            Expanded(child: _SocialButton(label: 'Guest', icon: Icons.person_rounded, onTap: () => Navigator.pushReplacementNamed(context, AppRoutes.home))),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 22),
                  TextButton(
                    onPressed: () => Navigator.pushNamed(context, AppRoutes.register),
                    child: const Text('Create new account', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _LoginLogo extends StatelessWidget {
  const _LoginLogo();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 94,
      height: 94,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: const LinearGradient(colors: [AppColors.pink, AppColors.purple, AppColors.cyan]),
        boxShadow: [BoxShadow(color: AppColors.purple.withOpacity(.45), blurRadius: 32, offset: const Offset(0, 15))],
      ),
      child: const Icon(Icons.graphic_eq_rounded, color: Colors.white, size: 50),
    );
  }
}

class _SocialButton extends StatelessWidget {
  const _SocialButton({required this.label, required this.icon, required this.onTap});

  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        height: 48,
        decoration: BoxDecoration(
          color: Colors.white.withOpacity(.10),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Colors.white.withOpacity(.14)),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: Colors.white),
            const SizedBox(width: 8),
            Text(label, style: const TextStyle(fontWeight: FontWeight.w800)),
          ],
        ),
      ),
    );
  }
}
