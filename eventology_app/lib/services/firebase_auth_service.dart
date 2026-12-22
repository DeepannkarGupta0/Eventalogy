import 'dart:async';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import '../core/firebase/firestore_config.dart';

enum SocialAuthProviderType {
  google,
  apple,
  github,
  microsoft,
}

class PhoneVerificationSession {
  final ConfirmationResult? webConfirmation;
  final String? verificationId;
  final bool autoSignedIn;

  const PhoneVerificationSession({
    this.webConfirmation,
    this.verificationId,
    this.autoSignedIn = false,
  });
}

class FirebaseAuthService {
  static final FirebaseAuth _auth = FirebaseAuth.instance;
  static final FirebaseFirestore _firestore = FirestoreConfig.instance;

  static User? get currentUser => _auth.currentUser;

  static Stream<User?> get authStateChanges => _auth.authStateChanges();

  /// Completes any pending OAuth redirect sign-in on Web (if popup was blocked).
  static Future<UserCredential?> completePendingRedirect() async {
    if (!kIsWeb) return null;
    try {
      final result = await _auth.getRedirectResult();
      if (result.user != null) {
        await _ensureUserDocument(result.user!);
      }
      return result.user != null ? result : null;
    } on FirebaseAuthException {
      return null;
    } catch (_) {
      return null;
    }
  }

  static Future<UserCredential> login(String email, String password) async {
    try {
      final credential = await _auth.signInWithEmailAndPassword(
        email: email,
        password: password,
      );
      if (credential.user != null) {
        await _ensureUserDocument(credential.user!);
      }
      return credential;
    } on FirebaseAuthException catch (e) {
      throw _handleAuthException(e);
    } catch (_) {
      throw Exception('An unexpected error occurred. Please try again.');
    }
  }

  static Future<UserCredential> signInWithSocial(
    SocialAuthProviderType type,
  ) async {
    final AuthProvider provider;
    switch (type) {
      case SocialAuthProviderType.google:
        provider = GoogleAuthProvider()
          ..addScope('email')
          ..addScope('profile')
          ..setCustomParameters({'prompt': 'select_account'});
        break;
      case SocialAuthProviderType.apple:
        provider = OAuthProvider('apple.com')
          ..addScope('email')
          ..addScope('name');
        break;
      case SocialAuthProviderType.github:
        provider = GithubAuthProvider()
          ..addScope('read:user')
          ..addScope('user:email');
        break;
      case SocialAuthProviderType.microsoft:
        provider = OAuthProvider('microsoft.com')
          ..addScope('email')
          ..setCustomParameters({'prompt': 'select_account'});
        break;
    }

    try {
      UserCredential credential;
      if (kIsWeb) {
        try {
          credential = await _auth.signInWithPopup(provider);
        } on FirebaseAuthException catch (e) {
          if (e.code == 'popup-blocked') {
            await _auth.signInWithRedirect(provider);
            throw Exception('Redirecting to ${type.name} sign-in...');
          }
          rethrow;
        }
      } else {
        credential = await _auth.signInWithProvider(provider);
      }

      if (credential.user != null) {
        await _ensureUserDocument(
          credential.user!,
          providerId: type.name,
        );
      }
      return credential;
    } on FirebaseAuthException catch (e) {
      throw _handleAuthException(e, providerLabel: type.name);
    } catch (e) {
      final msg = e.toString().replaceAll('Exception: ', '');
      throw Exception(msg);
    }
  }

  static Future<PhoneVerificationSession> startPhoneSignIn(
    String rawPhone,
  ) async {
    final normalized = _normalizePhone(rawPhone);
    try {
      if (kIsWeb) {
        final confirmation = await _auth.signInWithPhoneNumber(normalized);
        return PhoneVerificationSession(webConfirmation: confirmation);
      }

      final completer = Completer<PhoneVerificationSession>();
      await _auth.verifyPhoneNumber(
        phoneNumber: normalized,
        timeout: const Duration(seconds: 60),
        verificationCompleted: (PhoneAuthCredential credential) async {
          final result = await _auth.signInWithCredential(credential);
          if (result.user != null) {
            await _ensureUserDocument(result.user!, providerId: 'phone');
          }
          if (!completer.isCompleted) {
            completer.complete(const PhoneVerificationSession(autoSignedIn: true));
          }
        },
        verificationFailed: (FirebaseAuthException e) {
          if (!completer.isCompleted) {
            completer.completeError(_handleAuthException(e, providerLabel: 'phone'));
          }
        },
        codeSent: (String verificationId, int? resendToken) {
          if (!completer.isCompleted) {
            completer.complete(PhoneVerificationSession(verificationId: verificationId));
          }
        },
        codeAutoRetrievalTimeout: (String verificationId) {
          if (!completer.isCompleted) {
            completer.complete(PhoneVerificationSession(verificationId: verificationId));
          }
        },
      );
      return await completer.future;
    } on FirebaseAuthException catch (e) {
      throw _handleAuthException(e, providerLabel: 'phone');
    } catch (e) {
      if (e is Exception) rethrow;
      throw Exception('Failed to send OTP: $e');
    }
  }

  static Future<UserCredential> verifyPhoneOtp({
    required PhoneVerificationSession session,
    required String smsCode,
  }) async {
    try {
      final code = smsCode.trim();
      if (code.length < 4) {
        throw Exception('Please enter the 6-digit OTP code.');
      }

      UserCredential credential;
      if (kIsWeb) {
        if (session.webConfirmation == null) {
          throw Exception('Verification session expired. Request a new OTP.');
        }
        credential = await session.webConfirmation!.confirm(code);
      } else {
        if (session.verificationId == null) {
          throw Exception('Missing verification ID. Request a new OTP.');
        }
        final cred = PhoneAuthProvider.credential(
          verificationId: session.verificationId!,
          smsCode: code,
        );
        credential = await _auth.signInWithCredential(cred);
      }

      if (credential.user != null) {
        await _ensureUserDocument(credential.user!, providerId: 'phone');
      }
      return credential;
    } on FirebaseAuthException catch (e) {
      throw _handleAuthException(e, providerLabel: 'phone');
    } catch (e) {
      if (e is Exception) rethrow;
      throw Exception('OTP verification failed: $e');
    }
  }

  static Future<UserCredential> signInAsGuest() async {
    try {
      final credential = await _auth.signInAnonymously();
      if (credential.user != null) {
        await _ensureUserDocument(
          credential.user!,
          fallbackName: 'Guest Explorer',
          providerId: 'anonymous',
        );
      }
      return credential;
    } on FirebaseAuthException catch (e) {
      throw _handleAuthException(e, providerLabel: 'anonymous');
    } catch (_) {
      throw Exception('Could not start guest session.');
    }
  }

  static Future<UserCredential> signUp({
    required String email,
    required String password,
    required String name,
  }) async {
    try {
      final credential = await _auth.createUserWithEmailAndPassword(
        email: email,
        password: password,
      );

      final user = credential.user;
      if (user != null) {
        await user.updateDisplayName(name);
        await _firestore.collection('users').doc(user.uid).set({
          'uid': user.uid,
          'email': email,
          'name': name,
          'role': 'user',
          'authProvider': 'password',
          'createdAt': FieldValue.serverTimestamp(),
        }, SetOptions(merge: true));
      }
      return credential;
    } on FirebaseAuthException catch (e) {
      throw _handleAuthException(e);
    } catch (e) {
      if (e is FirebaseException) rethrow;
      throw Exception('An unexpected error occurred during signup: $e');
    }
  }

  static Future<void> resetPassword(String email) async {
    try {
      await _auth.sendPasswordResetEmail(email: email);
    } on FirebaseAuthException catch (e) {
      throw _handleAuthException(e);
    } catch (_) {
      throw Exception('Could not send reset email.');
    }
  }

  static Future<void> signOut() async {
    await _auth.signOut();
  }

  /// Ensures a Firestore user document exists on first OAuth/Phone/Anonymous login
  /// without ever overwriting an existing admin or vendor role.
  static Future<void> _ensureUserDocument(
    User user, {
    String? fallbackName,
    String? providerId,
  }) async {
    try {
      final docRef = _firestore.collection('users').doc(user.uid);
      final snap = await docRef.get();
      if (!snap.exists) {
        await docRef.set({
          'uid': user.uid,
          'email': user.email ?? '',
          'phone': user.phoneNumber ?? '',
          'name': (user.displayName?.trim().isNotEmpty ?? false)
              ? user.displayName!.trim()
              : (fallbackName ??
                  (user.phoneNumber?.isNotEmpty == true ? user.phoneNumber : 'Eventology User')),
          'photoUrl': user.photoURL,
          'role': 'user',
          'isAnonymous': user.isAnonymous,
          if (providerId != null) 'authProvider': providerId,
          'createdAt': FieldValue.serverTimestamp(),
          'updatedAt': FieldValue.serverTimestamp(),
        });
      } else {
        await docRef.set({
          if (user.email != null && user.email!.isNotEmpty) 'email': user.email,
          if (user.photoURL != null && user.photoURL!.isNotEmpty) 'photoUrl': user.photoURL,
          'lastLoginAt': FieldValue.serverTimestamp(),
        }, SetOptions(merge: true));
      }
    } catch (_) {
      // Non-fatal: AuthStateNotifier falls back safely to 'user' role.
    }
  }

  static String _normalizePhone(String input) {
    final trimmed = input.trim().replaceAll(RegExp(r'[\s\-()]'), '');
    if (trimmed.isEmpty) {
      throw Exception('Please enter a valid mobile number.');
    }
    if (trimmed.startsWith('+')) return trimmed;
    if (trimmed.length == 10) return '+91$trimmed';
    return '+$trimmed';
  }

  static Exception _handleAuthException(
    FirebaseAuthException e, {
    String? providerLabel,
  }) {
    switch (e.code) {
      case 'user-not-found':
        return Exception('No user found for that email.');
      case 'wrong-password':
        return Exception('Wrong password provided for that user.');
      case 'invalid-credential':
        return Exception('Invalid email or password.');
      case 'email-already-in-use':
        return Exception('An account already exists for that email.');
      case 'account-exists-with-different-credential':
        return Exception(
          'An account already exists with this email under another sign-in method. Sign in with your original method first.',
        );
      case 'invalid-email':
        return Exception('The email address is invalid.');
      case 'weak-password':
        return Exception('The password provided is too weak.');
      case 'popup-closed-by-user':
      case 'cancelled-popup-request':
        return Exception('Sign-in window was closed before completing.');
      case 'unauthorized-domain':
        return Exception(
          'This domain is not yet authorized in Firebase Auth (${Uri.base.host}). Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.',
        );
      case 'operation-not-allowed':
        final label = providerLabel ?? 'This sign-in method';
        return Exception(
          '$label is not enabled yet in Firebase Console -> Authentication -> Sign-in method.',
        );
      case 'invalid-phone-number':
        return Exception('Please enter a valid phone number with country code (e.g. +919876543210).');
      case 'invalid-verification-code':
        return Exception('Invalid OTP code. Please check and try again.');
      case 'too-many-requests':
        return Exception('Too many attempts. Please wait a moment and try again.');
      default:
        return Exception(e.message ?? 'Authentication failed.');
    }
  }
}
