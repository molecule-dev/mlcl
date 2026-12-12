import 'package:flutter_test/flutter_test.dart';
import 'package:molecule_core/molecule_core.dart';
import 'package:molecule_device/molecule_device.dart' as device;
import 'package:molecule_features/molecule_features.dart' as features;
import 'package:molecule_providers/molecule_providers.dart';
import 'package:molecule_ui/molecule_ui.dart' as ui;
import 'package:{{PROJECT_NAME}}/bonds.dart';

void main() {
  test('selected provider packages control runtime wiring', () {
    configureBonds();
    addTearDown(reset);
    expect(
      getProvider(stateBond),
      stateProvider == '@molecule/app-state-riverpod'
          ? isA<RiverpodStateProvider>()
          : isA<ValueNotifierStateProvider>(),
    );
    expect(
      getProvider(storageBond),
      storageProvider == '@molecule/app-storage-secure'
          ? isA<SecureStorage>()
          : isA<PreferencesStorage>(),
    );
    expect(
      getProvider(themeBond),
      themeProvider == '@molecule/app-theme-glass'
          ? isA<GlassThemeProvider>()
          : isA<MaterialThemeProvider>(),
    );
    expect(
      isBonded(queryBond),
      optionalProviders.contains('@molecule/app-query-memory'),
    );
    expect(
      isBonded(formsBond),
      optionalProviders.contains('@molecule/app-forms'),
    );
    expect(
      hasIconSet(),
      optionalProviders.contains('@molecule/app-icons-molecule'),
    );
    expect(
      hasCountryFlags(),
      optionalProviders.contains(
        '@molecule/app-country-flags-country-flag-icons',
      ),
    );
    expect(
      isBonded(ui.commandPaletteBond),
      optionalProviders.contains('@molecule/app-command-palette-cmdk'),
    );
    expect(
      isBonded(features.audioBond),
      optionalProviders.contains('@molecule/app-audio'),
    );
    expect(
      isBonded(features.recordingBond),
      optionalProviders.contains('@molecule/app-audio-recording'),
    );
    expect(
      isBonded(features.videoBond),
      optionalProviders.contains('@molecule/app-video'),
    );
    expect(
      isBonded(device.batteryBond),
      optionalProviders.contains('@molecule/app-battery'),
    );
    expect(
      isBonded(device.networkBond),
      optionalProviders.contains('@molecule/app-network'),
    );
    expect(
      isBonded(device.shareBond),
      optionalProviders.contains('@molecule/app-share'),
    );
    expect(
      isBonded(device.hapticsBond),
      optionalProviders.contains('@molecule/app-haptics'),
    );
    expect(
      isBonded(device.badgeBond),
      optionalProviders.contains('@molecule/app-badge'),
    );
    expect(
      isBonded(device.brightnessBond),
      optionalProviders.contains('@molecule/app-brightness'),
    );
    expect(
      isBonded(device.biometricsBond),
      optionalProviders.contains('@molecule/app-biometrics'),
    );
    expect(
      isBonded(device.motionBond),
      optionalProviders.contains('@molecule/app-motion'),
    );
    expect(
      isBonded(features.calendarBond),
      optionalProviders.contains('@molecule/app-calendar'),
    );
    expect(
      isBonded(features.chartBond),
      optionalProviders.contains('@molecule/app-charts'),
    );
    expect(
      isBonded(features.mapsBond),
      optionalProviders.contains('@molecule/app-maps'),
    );
    final store = getProvider(stateBond).createStore(10);
    addTearDown(store.dispose);
    final changes = <int>[];
    store.addListener(() => changes.add(store.value));
    store.update((value) => value * 2);
    expect(changes, [20]);
  });

  test('optional providers resolve the requested contracts', () {
    addTearDown(reset);
    configureBonds(
      enabled: const {
        '@molecule/app-query-memory',
        '@molecule/app-forms',
        '@molecule/app-notification-center-default',
        '@molecule/app-realtime-socketio',
        '@molecule/app-local-database',
        '@molecule/app-local-blob-store',
        '@molecule/app-logger',
        '@molecule/app-client-search',
        '@molecule/app-keyboard-shortcuts-hotkeys',
        '@molecule/app-stepper-default',
        '@molecule/app-timeline-default',
        '@molecule/app-color-picker-default',
        '@molecule/app-date-range-picker-default',
        '@molecule/app-icons-molecule',
        '@molecule/app-country-flags-country-flag-icons',
        '@molecule/app-command-palette-cmdk',
      },
    );
    expect(getProvider(queryBond), isA<QueryCache>());
    expect(getProvider(formsBond), isA<ReactiveFormsProvider>());
    expect(getProvider(notificationCenterBond), isA<InboxProvider>());
    expect(getProvider(realtimeBond), isA<SocketIoProvider>());
    expect(getProvider(documentDatabaseBond), isA<DocumentDatabaseProvider>());
    expect(getProvider(localBlobStoreBond), isA<DocumentBlobStoreProvider>());
    expect(getProvider(loggerBond), isA<Telemetry>());
    expect(getProvider(clientSearchBond), isA<MemorySearch>());
    expect(getProvider(shortcutsBond), isA<HardwareShortcuts>());
    expect(getProvider(ui.stepperBond), isA<ui.DefaultStepper>());
    expect(getProvider(ui.timelineBond), isA<ui.DefaultTimeline>());
    expect(getProvider(ui.colorPickerBond), isA<ui.DefaultColorPicker>());
    expect(getProvider(ui.dateRangePickerBond), isA<ui.DefaultDatePicker>());
    expect(getProvider(iconSetBond), same(moleculeIcons));
    expect(getIcon('arrow-down').viewBox, '0 0 16 16');
    expect(getProvider(countryFlagsBond), same(countryFlags));
    expect(getCountryFlag('us')?.svg, startsWith('<svg'));
    final commands = getProvider(ui.commandPaletteBond);
    expect(commands, isA<ui.NativeCommandPalette>());
    var selected = false;
    final palette = commands.createPalette(
      ui.PaletteOptions([
        ui.CommandGroup('account', 'Account', [
          ui.CommandItem('settings', 'Settings', () {
            selected = true;
            return null;
          }),
          ui.CommandItem('logout', 'Sign out', () => null),
        ]),
      ]),
    );
    addTearDown(palette.dispose);
    palette.open();
    palette.setQuery('stngs');
    expect(palette.enabled.single.id, 'settings');
    palette.execute('settings');
    expect(selected, isTrue);
  });

  test(
    'calendar, chart and map bonds reflect changes to a scheduled visit',
    () {
      addTearDown(reset);
      configureBonds(
        enabled: const {
          '@molecule/app-calendar',
          '@molecule/app-charts',
          '@molecule/app-maps',
        },
      );

      final day = DateTime(2026, 3, 12);
      final calendar = getProvider(features.calendarBond).createCalendar(
        features.CalendarOptions(
          date: day,
          view: features.CalendarView.day,
          events: const [],
        ),
      );
      addTearDown(calendar.dispose);
      final visit = features.CalendarEvent(
        id: 'visit',
        title: 'Field visit',
        start: day.copyWith(hour: 9),
        end: day.copyWith(hour: 10),
      );
      calendar.addEvent(visit);
      expect(calendar.during(day, DateTime(2026, 3, 13)).single.id, visit.id);

      final chart = getProvider(features.chartBond).createChart(
        features.ChartConfig(
          type: features.ChartType.bar,
          labels: const ['Thursday'],
          datasets: [
            features.ChartDataset.values('Visits', [calendar.events.length]),
          ],
        ),
      );
      addTearDown(chart.dispose);
      expect(chart.datasets.single.points.single.y, 1);

      const site = features.LatLng(51.5, -0.12);
      final map = getProvider(features.mapsBond)
          .createMap(const features.MapConfig(center: site));
      addTearDown(map.dispose);
      map.addMarker(features.MapPin(visit.id, site, title: visit.title));
      expect(map.markers.single.title, 'Field visit');

      calendar.next();
      expect(calendar.date, DateTime(2026, 3, 13));
      final next = calendar.during(calendar.date, DateTime(2026, 3, 14));
      chart.addData('Friday', [next.length]);
      expect(chart.labels, ['Thursday', 'Friday']);
      expect(chart.datasets.single.points.map((point) => point.y), [1, 0]);
      map.removeMarker(visit.id);
      expect(map.markers, isEmpty);
      calendar.destroy();
      expect(calendar.events, isEmpty);
    },
  );

  test(
    'media bonds validate sources and cancel before requesting a microphone',
    () async {
      addTearDown(reset);
      configureBonds(
        enabled: const {
          '@molecule/app-audio',
          '@molecule/app-audio-recording',
          '@molecule/app-video',
        },
      );
      final audio = getProvider(features.audioBond);
      expect(audio, isA<features.NativeAudioProvider>());
      await expectLater(audio.createPlayer([]), throwsArgumentError);
      final recorder = getProvider(features.recordingBond);
      expect(recorder, isA<features.NativeRecordingProvider>());
      final signal = features.RecordingCancellation()..cancel();
      addTearDown(signal.dispose);
      final cancelled = await recorder.start(signal: signal);
      expect(cancelled.discarded, isTrue);
      expect(cancelled.session, isNull);
      expect(
        (await recorder.start(mimeType: 'text/plain')).error,
        features.RecordingError.unsupported,
      );
      final video = features.VideoSession();
      addTearDown(video.dispose);
      expect(
        getProvider(features.videoBond),
        isA<features.NativeVideoProvider>(),
      );
      expect(video.provider, same(getProvider(features.videoBond)));
      await expectLater(video.load([]), throwsArgumentError);
    },
  );

  test('device controls validate requests before native access', () async {
    addTearDown(reset);
    configureBonds(
      enabled: const {
        '@molecule/app-badge',
        '@molecule/app-brightness',
        '@molecule/app-biometrics',
        '@molecule/app-motion',
      },
    );
    final badge = getProvider(device.badgeBond);
    expect(badge, isA<device.NativeBadge>());
    expect(await badge.get(), 0);
    final brightness = getProvider(device.brightnessBond);
    expect(brightness, isA<device.NativeBrightness>());
    await expectLater(
      brightness.setBrightness(double.nan),
      throwsArgumentError,
    );
    final biometrics = getProvider(device.biometricsBond);
    expect(biometrics, isA<device.NativeBiometrics>());
    await expectLater(biometrics.authenticate('  '), throwsArgumentError);
    final motion = getProvider(device.motionBond);
    expect(motion, isA<device.NativeMotion>());
    expect(() => motion.accelerometer(frequency: 0), throwsRangeError);
  });

  test(
    'device bonds use the selected transport without performing native actions',
    () async {
      addTearDown(reset);
      final source = _TransportDevice();
      bond(device.device, source);
      configureBonds(
        enabled: const {
          '@molecule/app-battery',
          '@molecule/app-network',
          '@molecule/app-share',
          '@molecule/app-haptics',
        },
      );
      expect(getProvider(device.batteryBond), isA<device.NativePower>());
      final network = getProvider(device.networkBond);
      expect(network, isA<device.NativeNetwork>());
      expect(source.reads, 0);
      expect(await network.checkConnectivity(), isFalse);
      source.transports.add(device.Transport.wifi);
      expect((await network.getStatus()).type, device.ConnectionType.wifi);
      expect(source.reads, 2);
      final share = getProvider(device.shareBond);
      expect(share, isA<device.NativeShare>());
      final empty = await share.share(const device.ShareOptions());
      expect(empty.completed, isFalse);
      expect(empty.error, isNotEmpty);
      final haptics = getProvider(device.hapticsBond);
      expect(haptics, isA<device.NativeHaptics>());
      await expectLater(
        haptics.vibrate(const Duration(milliseconds: -1)),
        throwsArgumentError,
      );
    },
  );
}

class _TransportDevice extends device.PlatformDevice {
  final transports = <device.Transport>{};
  int reads = 0;
  @override
  Future<Set<device.Transport>> network() async {
    reads++;
    return transports;
  }
}
