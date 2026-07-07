import 'package:flutter/material.dart';

import '../../core/app_routes.dart';
import '../../widgets/app_input.dart';
import '../../widgets/aurora_background.dart';
import '../../widgets/glass_card.dart';
import '../../widgets/primary_button.dart';

class RegisterScreen extends StatelessWidget {
  const RegisterScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: AuroraBackground(
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(22),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.arrow_back_ios_new_rounded),
                ),
                const SizedBox(height: 10),
                const Text('Create Account', style: TextStyle(fontSize: 31, fontWeight: FontWeight.w900)),
                const SizedBox(height: 8),
                Text('Register as user or room owner', style: TextStyle(color: Colors.white.withOpacity(.68))),
                const SizedBox(height: 26),
                GlassCard(
                  padding: const EdgeInsets.all(22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Full Name', style: TextStyle(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 10),
                      const AppInput(hint: 'Your name', icon: Icons.badge_outlined),
                      const SizedBox(height: 16),
                      const Text('Phone or Email', style: TextStyle(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 10),
                      const AppInput(hint: 'Phone or email', icon: Icons.alternate_email_rounded),
                      const SizedBox(height: 16),
                      const Text('Password', style: TextStyle(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 10),
                      const AppInput(hint: 'Create password', icon: Icons.lock_outline_rounded, obscure: true),
                      const SizedBox(height: 22),
                      PrimaryButton(
                        text: 'Create Account',
                        icon: Icons.person_add_alt_1_rounded,
                        onPressed: () => Navigator.pushReplacementNamed(context, AppRoutes.home),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
