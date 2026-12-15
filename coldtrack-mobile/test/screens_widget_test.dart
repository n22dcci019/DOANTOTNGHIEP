import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:coldtrack_mobile/models/coldtrack_models.dart';
import 'package:coldtrack_mobile/screens/customer_shipments_screen.dart';
import 'package:coldtrack_mobile/screens/driver_trip_screen.dart';
import 'package:coldtrack_mobile/screens/manager_threshold_screen.dart';
import 'package:coldtrack_mobile/services/api_service.dart';
import 'package:coldtrack_mobile/services/voice_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late ApiService fakeApi;
  late VoiceService voice;

  setUp(() {
    fakeApi = ApiService(baseUrl: 'http://127.0.0.1:3000', accessToken: 'test-token');
    voice = VoiceService();
  });

  testWidgets('Hình 4.7 DriverTripScreen renders trip telemetry and scoped voice panel', (tester) async {
    final summary = DriverSummary(
      me: MeProfile(
        id: 'd1',
        fullName: 'Trần Minh Khoa',
        email: 'khoa@coldtrack.vn',
        roleCode: 'driver',
        scopeLabel: 'Phạm vi cá nhân • Tài xế',
      ),
      dispatchHotline: '1900 6868',
      suggestions: const ['Kiểm tra nhiệt độ', 'Có cảnh báo gì không?'],
      activeTrip: DriverTripDetail(
        tripId: 't1',
        tripCode: 'CT-2026-0156',
        shipmentId: 's1',
        status: 'in_transit',
        statusLabel: 'Đang vận chuyển',
        version: 1,
        productType: 'Hải sản đông lạnh',
        deviceId: 'dev1',
        deviceCode: 'TB-8924',
        targetMin: -20.0,
        targetMax: -18.0,
        configVersionNo: 2,
        temperatureC: -18.8,
        humidityPct: 68.5,
        doorOpen: false,
        doorOpenCount: 3,
        doorCloseCount: 2,
        doorSensorStatus: 'ok',
        doorDistanceCm: 11.5,
        doorThresholdCm: 15,
        connectionState: 'online',
        alerts: const [],
      ),
    );

    await tester.pumpWidget(
      MaterialApp(
        home: DriverTripScreen(
          api: fakeApi,
          voice: voice,
          onLogout: () {},
          initialSummary: summary,
        ),
      ),
    );

    expect(find.text('Chuyến CT-2026-0156'), findsOneWidget);
    expect(find.text('-18,8 °C'), findsOneWidget);
    expect(find.text('Mở 3 · Đóng 2'), findsOneWidget);
    expect(find.text('Tốt (11,5 cm)'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Nhấn để nói với Trợ lý'),
      250,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Phạm vi cá nhân • Tài xế'), findsOneWidget);
    expect(find.text('Nhấn để nói với Trợ lý'), findsOneWidget);
  });

  testWidgets('Hình 4.8 ManagerThresholdScreen renders version sync, editor, confirmation sheet, and history', (tester) async {
    final trip = ManagedTripItem(
      tripId: 't1',
      tripCode: 'CT-2026-0156',
      shipmentId: 's1',
      status: 'in_transit',
      statusLabel: 'Đang vận chuyển',
      version: 2,
      productType: 'Thịt bò đông lạnh',
      driverName: 'Trần Minh Khoa',
      deviceId: 'dev1',
      deviceCode: 'TB-8924',
      connectionState: 'online',
      targetMin: -20.0,
      targetMax: -18.0,
      serverConfigVersionNo: 2,
      deviceConfigVersionNo: 2,
      temperatureC: -19.0,
    );

    final history = [
      TemperatureConfigVersion(
        id: 'cfg2',
        configVersionNo: 2,
        targetMin: -20.0,
        targetMax: -18.0,
        status: 'applied',
        issuedAt: DateTime(2026, 10, 30, 14, 0),
        appliedAt: DateTime(2026, 10, 30, 14, 0, 5),
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        home: ManagerThresholdScreen(
          api: fakeApi,
          trip: trip,
          issuerName: 'Thái Bảo Khang',
          initialHistory: history,
        ),
      ),
    );

    expect(find.text('Ngưỡng nhiệt CT-2026-0156'), findsOneWidget);
    expect(find.text('Thiết lập phiên bản mới (v3)'), findsOneWidget);
    for (final preset in ['Bảo quản mát (2°C → 8°C)', 'Test nhiệt độ phòng (22°C → 26°C)']) {
      await tester.ensureVisible(find.text(preset));
      await tester.tap(find.text(preset));
      await tester.pumpAndSettle();
      expect(tester.widget<ChoiceChip>(find.widgetWithText(ChoiceChip, preset)).selected, isTrue);
    }
    await tester.scrollUntilVisible(find.text('Lịch sử phiên bản ngưỡng'), 150);
    expect(find.text('Lịch sử phiên bản ngưỡng'), findsOneWidget);

    await tester.ensureVisible(find.text('Thiết lập & Xác nhận phiên bản v3'));
    await tester.tap(find.text('Thiết lập & Xác nhận phiên bản v3'));
    await tester.pumpAndSettle();

    expect(find.text('Xác nhận ban hành phiên bản v3'), findsOneWidget);
    expect(find.text('22,0 °C đến 26,0 °C'), findsOneWidget);
    expect(find.text('Xác nhận ban hành'), findsOneWidget);
  });

  testWidgets('CustomerShipmentsScreen renders only personal shipments with no internal fleet fields', (tester) async {
    final summary = CustomerSummary(
      me: MeProfile(
        id: 'c1',
        fullName: 'Nguyễn Văn An',
        email: 'an@mega.vn',
        roleCode: 'customer',
        scopeLabel: 'Phạm vi cá nhân • Khách hàng',
      ),
      suggestions: const ['Trạng thái lô hàng của tôi'],
      shipments: [
        CustomerShipmentItem(
          shipmentId: 's1',
          shipmentCode: 'CT-2026-0201',
          productType: 'Kem',
          status: 'in_transit',
          statusLabel: 'Đang vận chuyển',
          tempMin: -22.0,
          tempMax: -18.0,
          currentTemperatureC: -20.0,
          openAlertsCount: 0,
        ),
      ],
    );

    await tester.pumpWidget(
      MaterialApp(
        home: CustomerShipmentsScreen(
          api: fakeApi,
          voice: voice,
          onLogout: () {},
          initialSummary: summary,
        ),
      ),
    );

    expect(find.text('CT-2026-0201'), findsOneWidget);
    expect(find.text('Kem'), findsOneWidget);
    expect(find.textContaining('Phạm vi cá nhân • Khách hàng'), findsOneWidget);
    expect(find.textContaining('TB-'), findsNothing);
    expect(find.textContaining('Biển số'), findsNothing);
  });
}
