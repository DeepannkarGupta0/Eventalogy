import 'package:flutter/material.dart';

class AppColors {
  // Minimalist gold accent (use sparingly: <5% of viewport for primary CTA & active states)
  static const Color primary = Color(0xFFFFD700); // --accent-gold
  static const Color primaryLight = Color(0xFFFFF0A8); // --accent-champagne

  // Dark-luxury studio surfaces (locked to video_studio/STYLE.md)
  static const Color background = Color(0xFF070709); // --bg-primary
  static const Color surface = Color(0xFF141416); // --bg-surface
  static const Color surfaceLighter = Color(0xFF1F1F22); // --bg-surface-2
  static const Color surfaceHighlight = Color(0xFF27272A);

  // Semantic feedback
  static const Color success = Color(0xFF10B981);
  static const Color warning = Color(0xFFF59E0B);
  static const Color error = Color(0xFFFF4C4C);
  static const Color info = Color(0xFF60A5FA);

  // Typography
  static const Color textPrimary = Color(0xFFF9FAFB); // --text-primary
  static const Color textSecondary = Color(0xFF9CA3AF); // --text-secondary

  // Hairline borders & subtle glass fills
  static const Color glassBorder = Color(
    0x1AFFFFFF,
  ); // 1px rgba(255,255,255,0.10)
  static const Color glassBackground = Color(
    0x0AFFFFFF,
  ); // rgba(255,255,255,0.04)

  // Legacy muted aliases kept only for non-studio admin/vendor ledger compatibility
  @Deprecated(
    'Avoid neon accents in studio UI; use AppColors.textSecondary or AppColors.primary.',
  )
  static const Color accentBlue = Color(0xFF64748B);
  @Deprecated('Avoid neon accents in studio UI; use AppColors.surfaceLighter.')
  static const Color accentPurple = Color(0xFF71717A);
}
