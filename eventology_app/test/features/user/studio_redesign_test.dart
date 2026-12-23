import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:eventology_app/core/widgets/web_nav_bar.dart';
import 'package:eventology_app/features/user/profile/user_profile_view.dart';
import 'package:eventology_app/features/user/whatsapp/whatsapp_link_screen.dart';
import 'package:eventology_app/services/client_mode_notifier.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    clientModeNotifier.setClientMode(false);
  });

  tearDown(() {
    clientModeNotifier.setClientMode(false);
  });

  group('Minimalist Studio Navigation & Client Mode', () {
    testWidgets(
      'WebNavBar shows 5 clean links, Client Mode toggle, and hides internal actions in Client Mode',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(1280, 800));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        await tester.pumpWidget(
          const MaterialApp(
            home: Scaffold(
              appBar: WebNavBar(currentIndex: 0),
              body: SizedBox(),
            ),
          ),
        );

        expect(find.text('Workspace'), findsOneWidget);
        expect(find.text('Planner'), findsOneWidget);
        expect(find.text('Venues'), findsOneWidget);
        expect(find.text('Crews'), findsOneWidget);
        expect(find.text('Events'), findsOneWidget);
        expect(find.text('Present'), findsOneWidget);
        expect(find.text('New Event'), findsOneWidget);
        expect(find.text('FLAGSHIP STUDIO'), findsNothing);
        expect(find.text('Sign In'), findsOneWidget);

        await tester.tap(find.text('Present'));
        await tester.pumpAndSettle();

        expect(clientModeNotifier.isClientMode, isTrue);
        expect(find.text('Client Mode'), findsOneWidget);
        expect(find.text('Sign In'), findsNothing);
        expect(find.text('New Event'), findsOneWidget);
      },
    );

    testWidgets('UserProfileView shows account and planning sections', (
      tester,
    ) async {
      await tester.pumpWidget(const MaterialApp(home: UserProfileView()));
      await tester.pumpAndSettle();

      expect(find.text('Account'), findsAtLeastNWidgets(1));
      expect(find.text('Planning'), findsOneWidget);
      expect(find.text('Messaging channels'), findsOneWidget);
      expect(find.text('Become a partner'), findsOneWidget);

      clientModeNotifier.setClientMode(true);
      await tester.pumpAndSettle();

      // Profile remains usable in client mode and still shows planning entries.
      expect(find.text('My events'), findsOneWidget);
    });
  });

  group('Messaging Channel Link Hub', () {
    testWidgets(
      'Renders WhatsApp and Instagram cards and generates codes via API',
      (tester) async {
        final mockClient = MockClient((request) async {
          if (request.url.path.endsWith(
            '/api/omnichannel/generate-link-token',
          )) {
            return http.Response(
              jsonEncode({
                'success': true,
                'token': 'LNK-IG-ABCD1234',
                'channel': 'instagram',
                'expiresAt': '2026-12-16T03:00:00.000Z',
              }),
              200,
            );
          }
          if (request.url.path.endsWith('/api/connectors/keys')) {
            return http.Response(
              jsonEncode({
                'success': true,
                'apiKey': 'evt_mcp_test_secret_12345',
                'token': 'evt_mcp_test_secret_12345',
              }),
              201,
            );
          }
          return http.Response(jsonEncode({'error': 'Not found'}), 404);
        });

        await tester.pumpWidget(
          MaterialApp(
            home: WhatsAppLinkScreen(
              httpClient: mockClient,
              tokenProvider: () async => 'firebase_test_jwt',
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('WhatsApp'), findsOneWidget);
        expect(find.text('Instagram'), findsOneWidget);
        expect(find.text('AI Connectors (MCP)'), findsNothing);

        await tester.ensureVisible(find.text('Generate code'));
        await tester.tap(find.text('Generate code'));
        await tester.pumpAndSettle();
        expect(find.text('LNK-IG-ABCD1234'), findsOneWidget);
      },
    );
  });
}
