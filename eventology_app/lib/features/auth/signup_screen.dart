import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_colors.dart';
import '../../services/auth_state_notifier.dart';
import '../../services/firebase_auth_service.dart';
import '../../services/vendor_registration_service.dart';
import '../../core/firebase/firestore_config.dart';
import '../../core/database/collections.dart';
import 'auth_provider_buttons.dart';

class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key});

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  // Vendor specific controllers
  final _businessNameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _gstController = TextEditingController();

  bool _isVendor = false;
  bool _isLoading = false;
  bool _categoriesLoading = true;

  List<Map<String, dynamic>> _categories = [];
  List<String> _selectedCategories = [];

  @override
  void initState() {
    super.initState();
    _fetchCategories();
  }

  Future<void> _fetchCategories() async {
    try {
      final snap = await FirestoreConfig.instance
          .collection(Collections.categories)
          .get();
      if (mounted) {
        setState(() {
          _categories = snap.docs
              .map((d) => {'id': d.id, 'name': d.data()['name']})
              .toList();
        });
      }
    } catch (e) {
      debugPrint('Error fetching categories: $e');
      // Fallback categories if Firestore fails (e.g., due to auth rules before login)
      // Categories load from the live catalog; no placeholder list is shown.
    } finally {
      if (mounted) {
        setState(() {
          _categoriesLoading = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _businessNameController.dispose();
    _phoneController.dispose();
    _gstController.dispose();
    super.dispose();
  }

  void _handleSignup() async {
    final name = _nameController.text.trim();
    final email = _emailController.text.trim();
    final password = _passwordController.text;

    if (name.isEmpty || email.isEmpty || password.isEmpty) {
      _showError('Please fill in all required fields');
      return;
    }

    if (_isVendor) {
      if (_businessNameController.text.isEmpty ||
          _phoneController.text.isEmpty ||
          _selectedCategories.isEmpty) {
        _showError(
          'Please fill in vendor details and select at least one category',
        );
        return;
      }
    }

    setState(() => _isLoading = true);

    try {
      final user = await FirebaseAuthService.signUp(
        email: email,
        password: password,
        name: name,
      );

      if (_isVendor && user.user != null) {
        // Register the vendor through the backend so the account receives the
        // vendor role claim together with its Firestore profile.
        try {
          await VendorRegistrationService.registerVendor({
            'businessName': _businessNameController.text.trim(),
            'ownerName': name,
            'email': email,
            'phone': _phoneController.text.trim(),
            'categoryIds': _selectedCategories,
            'gstNumber': _gstController.text.trim(),
          });
          await authStateNotifier.refreshRoleClaims();
        } catch (_) {
          if (mounted) {
            _showError(
              'Your account was created, but your partner profile could not be saved. Sign in and finish your partner profile from Account.',
            );
          }
          return;
        }

        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Partner application received. Next: set up your availability (operating days, hours, and capacity). Your profile goes live after review.',
              ),
              backgroundColor: AppColors.success,
            ),
          );
        }
      }

      // The auth state listener will automatically redirect to home/dashboard.
    } catch (e) {
      if (mounted) {
        _showError(_friendlySignupError(e));
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  String _friendlySignupError(Object error) {
    final text = error.toString().toLowerCase();
    if (text.contains('email-already-in-use')) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (text.contains('weak-password')) {
      return 'Use a password with at least 6 characters.';
    }
    if (text.contains('invalid-email')) {
      return 'Enter a valid email address.';
    }
    if (text.contains('network') || text.contains('unavailable')) {
      return "Couldn't reach the server. Check your connection and try again.";
    }
    return "Couldn't create your account. Check your details and try again.";
  }

  void _showError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: AppColors.error),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24.0),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const SizedBox(height: 20),
                  Center(
                    child: Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.diamond_outlined,
                        size: 48,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  Text(
                    'Join Eventalogy',
                    style: Theme.of(context).textTheme.displaySmall?.copyWith(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.bold,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Create an account to continue',
                    style: TextStyle(color: AppColors.textSecondary),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 40),

                  // User vs Vendor Toggle
                  Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: AppColors.textPrimary.withValues(alpha: 0.05),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.glassBorder),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: GestureDetector(
                            onTap: () => setState(() => _isVendor = false),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              decoration: BoxDecoration(
                                color: !_isVendor
                                    ? AppColors.primary
                                    : Colors.transparent,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Text(
                                'User',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: !_isVendor
                                      ? Colors.black
                                      : AppColors.textPrimary,
                                ),
                              ),
                            ),
                          ),
                        ),
                        Expanded(
                          child: GestureDetector(
                            onTap: () => setState(() => _isVendor = true),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              decoration: BoxDecoration(
                                color: _isVendor
                                    ? AppColors.primary
                                    : Colors.transparent,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Text(
                                'Partner / Vendor',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: _isVendor
                                      ? Colors.black
                                      : AppColors.textPrimary,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 40),

                  // Basic Info
                  _buildGlassTextField(
                    controller: _nameController,
                    label: 'Full Name',
                    hint: 'Enter your name',
                  ),
                  const SizedBox(height: 16),
                  _buildGlassTextField(
                    controller: _emailController,
                    label: 'Email Address',
                    hint: 'Enter your email',
                  ),
                  const SizedBox(height: 16),
                  _buildGlassTextField(
                    controller: _passwordController,
                    label: 'Password',
                    hint: 'Create a password',
                    isPassword: true,
                  ),
                  const SizedBox(height: 32),

                  // Vendor specific info
                  if (_isVendor) ...[
                    const Divider(color: AppColors.glassBorder),
                    const SizedBox(height: 24),
                    const Text(
                      'Partner Details',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 16),
                    _buildGlassTextField(
                      controller: _businessNameController,
                      label: 'Business Name',
                      hint: 'E.g. Royal Catering',
                    ),
                    const SizedBox(height: 16),
                    _buildGlassTextField(
                      controller: _phoneController,
                      label: 'Phone Number',
                      hint: 'E.g. +91 9876543210',
                    ),
                    const SizedBox(height: 16),
                    _buildGlassTextField(
                      controller: _gstController,
                      label: 'GST Number (Optional)',
                      hint: 'E.g. 22AAAAA0000A1Z5',
                    ),
                    const SizedBox(height: 24),

                    const Text(
                      'Expertise / Category',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 12),
                    if (_categoriesLoading)
                      const Center(child: CircularProgressIndicator())
                    else if (_categories.isEmpty)
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            "Categories couldn't be loaded right now. Check your connection and try again, or sign up as a customer and apply later.",
                            style: TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 13,
                              height: 1.45,
                            ),
                          ),
                          const SizedBox(height: 8),
                          OutlinedButton(
                            onPressed: () {
                              setState(() => _categoriesLoading = true);
                              _fetchCategories();
                            },
                            child: const Text('Try again'),
                          ),
                        ],
                      )
                    else
                      GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              crossAxisSpacing: 12,
                              mainAxisSpacing: 12,
                              childAspectRatio: 2.5,
                            ),
                        itemCount: _categories.length,
                        itemBuilder: (context, index) {
                          final cat = _categories[index];
                          final isSelected = _selectedCategories.contains(
                            cat['id'],
                          );
                          return GestureDetector(
                            onTap: () {
                              setState(() {
                                if (isSelected) {
                                  _selectedCategories.remove(cat['id']);
                                } else {
                                  _selectedCategories.add(cat['id']);
                                }
                              });
                            },
                            child: Container(
                              decoration: BoxDecoration(
                                color: isSelected
                                    ? AppColors.primary.withValues(alpha: 0.15)
                                    : AppColors.textPrimary.withValues(
                                        alpha: 0.03,
                                      ),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: isSelected
                                      ? AppColors.primary
                                      : AppColors.glassBorder,
                                  width: isSelected ? 2 : 1,
                                ),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(
                                    _getIconForCategory(cat['name']),
                                    color: isSelected
                                        ? AppColors.primary
                                        : AppColors.textSecondary,
                                    size: 16,
                                  ),
                                  const SizedBox(width: 8),
                                  Flexible(
                                    child: Text(
                                      cat['name'],
                                      style: TextStyle(
                                        color: isSelected
                                            ? AppColors.textPrimary
                                            : AppColors.textSecondary,
                                        fontWeight: isSelected
                                            ? FontWeight.bold
                                            : FontWeight.normal,
                                        fontSize: 12,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    const SizedBox(height: 32),
                  ],

                  // Submit
                  SizedBox(
                    width: double.infinity,
                    height: 54,
                    child: ElevatedButton(
                      onPressed: _isLoading ? null : _handleSignup,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.black,
                        disabledBackgroundColor: AppColors.surfaceLighter,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      child: _isLoading
                          ? const SizedBox(
                              height: 20,
                              width: 20,
                              child: CircularProgressIndicator(
                                color: Colors.black,
                                strokeWidth: 2,
                              ),
                            )
                          : Text(
                              _isVendor ? 'Apply as partner' : 'Create account',
                              style: const TextStyle(
                                fontSize: 15.5,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Multi-Provider Firebase Auth (Google, Phone OTP, Apple, GitHub, Microsoft)
                  AuthProviderButtons(
                    isBusy: _isLoading,
                    onBusyChanged: (val) => setState(() => _isLoading = val),
                    showGuestOption: false,
                  ),
                  const SizedBox(height: 24),

                  TextButton(
                    onPressed: () => context.go('/login'),
                    child: const Text(
                      'Already have an account? Sign In',
                      style: TextStyle(color: AppColors.textSecondary),
                    ),
                  ),
                  const SizedBox(height: 40),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  IconData _getIconForCategory(String name) {
    final n = name.toLowerCase();
    if (n.contains('venue')) return Icons.location_city;
    if (n.contains('cater')) return Icons.restaurant;
    if (n.contains('photo') || n.contains('video')) return Icons.camera_alt;
    if (n.contains('decor')) return Icons.celebration;
    if (n.contains('music') || n.contains('dj')) return Icons.music_note;
    if (n.contains('makeup') || n.contains('beauty')) return Icons.brush;
    return Icons.star;
  }

  Widget _buildGlassTextField({
    required TextEditingController controller,
    required String label,
    required String hint,
    bool isPassword = false,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 14,
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 12),
        Container(
          decoration: BoxDecoration(
            color: AppColors.textPrimary.withValues(alpha: 0.03),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: TextField(
            controller: controller,
            obscureText: isPassword,
            style: const TextStyle(color: AppColors.textPrimary),
            decoration: InputDecoration(
              hintText: hint,
              hintStyle: const TextStyle(color: AppColors.textSecondary),
              border: InputBorder.none,
              contentPadding: const EdgeInsets.all(20),
            ),
          ),
        ),
      ],
    );
  }
}
