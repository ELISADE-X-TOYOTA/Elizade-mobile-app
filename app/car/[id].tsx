import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Dimensions,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { APP } from '../../src/constants/app';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompareButton } from '../../src/components/CompareButton';
import { NotifyMeCard } from '../../src/components/NotifyMeCard';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { Skeleton } from '../../src/components/Skeleton';
import { Txt } from '../../src/components/Txt';
import { Vehicle360Viewer } from '../../src/components/Vehicle360Viewer';
import { ON_DARK_INK, OVERLAY_CHIP, OVERLAY_CHIP_INK, solid, tint } from '../../src/theme/colors';
import { vehicleSubtitle, vehicleTitle, Vehicle } from '../../src/domain/types';
import { activeTestDriveFor } from '../../src/domain/bookings';
import { activeReservationFor, reserveActionFor } from '../../src/domain/reservations';
import { callSupport } from '../../src/utils/contact';
import { useReservations } from '../../src/hooks/useReservations';
import { useTestDrives } from '../../src/hooks/useTestDrives';
import { useVehicle } from '../../src/hooks/useVehicles';
import { useNotifyMeStore } from '../../src/store/useNotifyMeStore';
import { useStore } from '../../src/store/useStore';
import { useWatchlistStore } from '../../src/store/useWatchlistStore';
import { requireAccount } from '../../src/auth/guest';
import { radius, spacing } from '../../src/theme/spacing';
import { useTheme } from '../../src/theme/useTheme';
import { mileage } from '../../src/utils/format';
import { QuoteModal } from '../../src/components/QuoteModal';
import { SalesMode, TestDriveModal } from '../../src/components/TestDriveModal';

const { width } = Dimensions.get('window');

export default function CarDetails() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { vehicle, loading, error, reload } = useVehicle(id ?? '');
  const isFav = useWatchlistStore((s) =>
    vehicle ? s.items.some((i) => i.model === vehicle.model) : false,
  );
  const toggleVehicle = useWatchlistStore((s) => s.toggleVehicle);
  const [sale, setSale] = useState<SalesMode | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  /** Sticky-bar height, measured on layout. 140 is only the first-frame guess. */
  const [barHeight, setBarHeight] = useState(140);
  /*
    The same measurement, published for the compare tray.

    The tray is mounted once at the app root and cannot see this screen's
    sticky bar, so it docked at ~50pt from the bottom and landed on top of it —
    Reserve and Test Drive were underneath the dock the moment a car was staged
    for comparison. Sharing the measured height rather than letting the tray
    guess keeps it correct on a handset with a gesture bar and one without.
  */
  const setStickyBarHeight = useStore((s) => s.setStickyBarHeight);
  useEffect(() => {
    setStickyBarHeight(barHeight);
  }, [barHeight, setStickyBarHeight]);
  // Reset on the way out, or the tray floats above a bar that is no longer
  // there on whatever screen comes next.
  useEffect(() => () => setStickyBarHeight(0), [setStickyBarHeight]);
  const notifyStatus = useNotifyMeStore((s) => s.statuses[id ?? '']);
  const notifyLoading = useNotifyMeStore((s) => s.loading[id ?? ''] ?? false);
  const notifyError = useNotifyMeStore((s) => s.errors[id ?? '']);
  const loadNotifyStatus = useNotifyMeStore((s) => s.load);
  const subscribeToNotifyMe = useNotifyMeStore((s) => s.subscribe);
  const unsubscribeFromNotifyMe = useNotifyMeStore((s) => s.unsubscribe);

  useEffect(() => {
    if (id) loadNotifyStatus(id);
  }, [id, loadNotifyStatus]);

  /*
    Does this customer already have a test drive booked on THIS car?

    The action bar asked every time. It read "Test Drive" and routed to the
    booking form whether or not one was already booked, so the screen gave a
    customer no way to tell — and the backend has no duplicate guard on test
    drives the way it does on reservations, so booking the same car twice
    simply worked, opening a second sales lead for one customer's one
    intention.

    Reloaded on focus, not just on mount: the booking form is pushed on top of
    this screen, so returning from it does not remount and a mount-only fetch
    would leave the button still inviting a booking that had just been made.
  */
  const { bookings: myTestDrives, reload: reloadTestDrives } = useTestDrives();
  const { reservations: myReservations, reload: reloadReservations } = useReservations();
  useFocusEffect(
    useCallback(() => {
      reload();
      reloadTestDrives();
      reloadReservations();
    }, [reload, reloadTestDrives, reloadReservations]),
  );
  // The "which booking counts" rule lives in `src/domain/bookings.ts` and is
  // tested there: counting a completed or cancelled one would permanently
  // block rebooking, which looks identical from the outside to the bug this
  // fixes — a button that will not let you do the thing.
  const bookedTestDrive = useMemo(
    () => activeTestDriveFor(myTestDrives, id ?? ''),
    [myTestDrives, id],
  );

  /*
    Same again for reservations. The deposit sheet lives ON this screen, so
    a successful hold does not change focus — the reload is wired to the
    sheet closing instead, and the button flips as the sheet comes down.
  */
  const myReservation = useMemo(
    () => activeReservationFor(myReservations, id ?? ''),
    [myReservations, id],
  );

  /*
    Dialling lives in `src/utils/contact.ts`. This screen had its own copy,
    with its own hardcoded number, which is how the dealer card and the
    Support tab came to dial different lines.
  */
  const callDealer = useCallback(() => callSupport(tr('shop.callDealer')), [tr]);

  const shareVehicle = useCallback(async (vehicle: Vehicle) => {
    const title = vehicleTitle(vehicle);
    const lines = [
      `Check out the ${title} at Elizade Connect.`,
      vehicle.year ? `Year: ${vehicle.year}` : null,
      vehicle.trim ? `Trim: ${vehicle.trim}` : null,
      // No price in the shared text either — it would put the figure back in
      // circulation on WhatsApp, which is where it would stick.
      null,
      vehicle.location ? `Available at ${vehicle.location}` : null,
      '',
      'Contact Elizade to learn more or book a test drive.',
    ].filter((line): line is string => Boolean(line));

    try {
      await Share.share({ message: lines.join('\n'), title });
    } catch {
      // User dismissed the sheet — not an error.
    }
  }, []);

  if (loading) return <DetailLoading />;
  if (error || !vehicle) return <DetailError message={error} />;

  const v = vehicle;
  const isAvailable = v.availability === 'available';
  const availabilityLabel =
    v.availability === 'reserved'
      ? tr('shop.reserved')
      : v.availability === 'sold'
        ? tr('shop.sold')
        : isAvailable
          ? tr('shop.available')
          : tr('shop.unavailable');
  const availabilityIcon: keyof typeof Ionicons.glyphMap =
    v.availability === 'sold' ? 'close-circle' : isAvailable ? 'checkmark-circle' : 'time';
  // A sold car cannot be test driven or reserved — the API rejects both with a
  // 400. Leaving the buttons live would make them one more control that looks
  // ready and does nothing. `reserved` is NOT included here because a test
  // drive on a reserved car is still accepted; reserving one is not (409),
  // which `reserveAction` handles separately below.
  const salesActionsDisabled = v.availability === 'sold' || v.availability === 'unavailable';
  // Three states: reserve it, you already hold it, or somebody else does.
  // The rule is in `src/domain/reservations.ts` and tested there.
  const reserveAction = reserveActionFor(v.availability, myReservation);
  const availabilityFill = v.availability === 'sold' ? t.colors.error : isAvailable ? t.colors.success : t.colors.warning;
  const availabilityText = v.availability === 'sold' ? t.colors.errorText : isAvailable ? t.colors.successText : t.colors.warningText;

  const specs: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; value: string }[] = [
    { icon: 'engine', label: 'Engine', value: v.engine },
    { icon: 'flash', label: 'Power', value: `${v.horsepower} hp` },
    { icon: 'car-shift-pattern', label: 'Transmission', value: v.transmission },
    { icon: 'gas-station', label: 'Fuel', value: v.fuelType },
    { icon: 'car-seat', label: 'Seats', value: `${v.seats}` },
    { icon: 'speedometer', label: 'Mileage', value: mileage(v.mileage) },
    { icon: 'palette', label: 'Color', value: v.color },
    { icon: 'calendar', label: 'Year', value: `${v.year}` },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      {/*
        Padding is MEASURED, not guessed. It was a hardcoded 140, but the
        sticky bar's real height is its content plus `insets.bottom` — which is
        0 on an older handset and ~34pt on one with a gesture bar. On those, the
        bar covered the last card, clipping the dealer name and verification
        line. Measuring means it is correct on every device instead of on the
        one it was eyeballed against.
      */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: barHeight + spacing.lg }}
      >
        {/* Interactive image viewer + detail-backed configuration */}
        <View>
          <Vehicle360Viewer vehicle={v} />

          {/* Top bar */}
          <View style={[styles.topbar, { top: insets.top + 4 }]}>
            <CircleBtn icon="arrow-back" onPress={() => router.back()} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <CompareButton vehicle={v} size={40} />
              <CircleBtn icon="share-social-outline" onPress={() => shareVehicle(v)} />
              <CircleBtn
                icon={isFav ? 'heart' : 'heart-outline'}
                // Their handler (heart = server watchlist), our `solid()` —
                // `error` is a FillColor now and will not compile bare.
                tint={isFav ? solid(t.colors.error) : undefined}
                onPress={() => {
                  requireAccount('watchlist', () => {
                    toggleVehicle(v).catch(() => {});
                  });
                }}
              />
            </View>
          </View>

        </View>

        {/* Body sheet */}
        <View style={[styles.sheet, { backgroundColor: t.colors.surfaceAlt }]}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Txt variant="headlineMedium">{vehicleTitle(v)}</Txt>
              <Txt tone="secondary" style={{ marginTop: 4 }}>
                {vehicleSubtitle(v)}
              </Txt>
            </View>
            <View style={[styles.ratingPill, { backgroundColor: tint(t.colors.warning, 0.12) }]}>
              <Ionicons name="star" size={16} color={t.colors.warningText} />
              <Txt variant="titleSmall" color={t.colors.warningText} style={{ marginLeft: 4 }}>
                {v.rating}
              </Txt>
              <Txt variant="bodySmall" tone="secondary">
                {'  '}({v.reviewCount})
              </Txt>
            </View>
          </View>

          <View style={[styles.row, { marginTop: 8 }]}>
            <Ionicons name="location" size={16} color={t.colors.primary} />
            <Txt style={{ marginLeft: 4, flex: 1 }}>{v.location}</Txt>
            {v.isVerified && (
              <View style={[styles.verified, { backgroundColor: tint(t.colors.success, 0.12) }]}>
                <Ionicons name="shield-checkmark" size={13} color={t.colors.successText} />
                <Txt variant="labelSmall" color={t.colors.successText} style={{ marginLeft: 4 }}>{tr('shop.verified')}</Txt>
              </View>
            )}
          </View>

          {/*
            Not when the hold is THIS customer's. "Get an alert when this
            vehicle becomes available to reserve" makes no sense to the
            person who just reserved it — and it sat directly above a live
            Reserve button on the same screen.
          */}
          {!isAvailable && !myReservation && (
            <NotifyMeCard
              vehicle={v}
              status={notifyStatus}
              loading={notifyLoading}
              error={notifyError}
              onSubscribe={() =>
                requireAccount('alerts', () => {
                  subscribeToNotifyMe(v.id).catch(() => {});
                })
              }
              onUnsubscribe={() => unsubscribeFromNotifyMe(v.id).catch(() => {})}
            />
          )}

          {/* Specs */}
          <Txt variant="titleLarge" style={{ marginTop: spacing.xl, marginBottom: spacing.md }}>{tr('shop.specifications')}</Txt>
          <View style={styles.specGrid}>
            {specs.map((s) => (
              <View key={s.label} style={[styles.specCard, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
                <View style={[styles.specIcon, { backgroundColor: t.colors.primary + '14' }]}>
                  <MaterialCommunityIcons name={s.icon} size={19} color={t.colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="bodySmall" tone="secondary">
                    {s.label}
                  </Txt>
                  <Txt variant="titleSmall" numberOfLines={1}>
                    {s.value}
                  </Txt>
                </View>
              </View>
            ))}
          </View>

          {/* Features */}
          <Txt variant="titleLarge" style={{ marginTop: spacing.xl, marginBottom: spacing.md }}>{tr('shop.features')}</Txt>
          <View style={styles.features}>
            {v.features.map((f) => (
              <View key={f} style={[styles.feature, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
                <Ionicons name="checkmark-circle" size={15} color={t.colors.successText} />
                <Txt variant="titleSmall" style={{ marginLeft: 6 }}>
                  {f}
                </Txt>
              </View>
            ))}
          </View>

          {/* Buying tools */}
          <Txt variant="titleLarge" style={{ marginTop: spacing.xl, marginBottom: spacing.md }}>{tr('shop.buyingTools')}</Txt>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <ToolBtn
              icon="document-text"
              label={tr('shop.getQuote')}
              onPress={() => requireAccount('quote', () => setQuoteOpen(true))}
            />
            <ToolBtn
              icon="swap-horizontal"
              label={tr('shop.tradeIn')}
              onPress={() => requireAccount('tradeIn', () => router.push('/trade-in'))}
            />
          </View>

          {/* Owner */}
          <View style={[styles.owner, { backgroundColor: t.colors.surface, borderColor: t.colors.border }, t.shadows.soft]}>
            <View style={[styles.ownerAvatar, { backgroundColor: t.colors.primary }]}>
              <Ionicons name="storefront" size={22} color={ON_DARK_INK} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Txt variant="titleMedium" numberOfLines={1}>{v.dealerName}</Txt>
              {/*
                The owner count that used to sit here was invented. `ownerHistory`
                was hardcoded to 1 in the vehicle mapper — no backend field feeds
                it — so every car on the platform read "Verified Dealer · 1 owner"
                whether it was new, ex-demo or third-hand. Previous ownership is a
                material fact about a used car, and stating it next to a
                verification badge lends it exactly the authority it had not
                earned. Removed rather than defaulted: there is no data, and the
                honest rendering of no data is silence.
              */}
              <Txt variant="bodySmall" tone="secondary" numberOfLines={1}>
                {tr('shop.verifiedDealer')}
              </Txt>
            </View>
            <RoundAction
              icon="chatbubble-outline"
              accessibilityLabel={tr('shop.messageDealer')}
              onPress={() => router.push('/support')}
            />
            <View style={{ width: 8 }} />
            <RoundAction
              icon="call"
              accessibilityLabel={tr('shop.callDealer')}
              onPress={callDealer}
            />
          </View>
        </View>
      </ScrollView>

      {/* Sticky bottom bar */}
      <View
        onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
        style={[styles.bottombar, { backgroundColor: t.colors.surface, paddingBottom: insets.bottom + 12 }, t.shadows.elevated]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {/*
            THE PRICE USED TO SIT HERE. Removed on Elizade's instruction: the
            catalogue does not quote a figure. "Get Quote" in Buying Tools
            above is how a customer asks for one, and that still returns a
            real quotation with the vehicle's actual price.
          */}
          <View style={{ flex: 1 }}>
            <Txt variant="titleMedium" numberOfLines={1}>
              {vehicleTitle(v)}
            </Txt>
          </View>
          {/*
            THIS CHIP SAID "Available" ON EVERY CAR. It was hardcoded to the
            success colours and the `available` string, while the three
            variables computed for it — label, fill and text colour — sat
            unused a hundred lines above. A sold or reserved vehicle showed a
            green tick and the word Available in the one place a buyer looks
            before acting.
          */}
          <View style={[styles.availChip, { backgroundColor: tint(availabilityFill, 0.12) }]}>
            <Ionicons name={availabilityIcon} size={14} color={availabilityText} />
            <Txt variant="labelSmall" color={availabilityText} style={{ marginLeft: 4 }}>{availabilityLabel}</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            {/*
              Once this customer holds the car, the button says so and opens
              My Reservations — the same acknowledgement the test-drive button
              gives. It used to read "Reserve" regardless, and on a reserved
              car that was a dead control: the API refuses a second hold.
            */}
            {reserveAction === 'booked' ? (
              <PrimaryButton
                label={tr('shop.reservationBooked')}
                icon="checkmark-circle"
                variant="outline"
                onPress={() => router.push('/reservations')}
              />
            ) : (
              <PrimaryButton
                label={tr('shop.reserve')}
                variant="outline"
                disabled={reserveAction === 'blocked'}
                onPress={() => requireAccount('reserve', () => setSale('reserve'))}
              />
            )}
          </View>
          <View style={{ flex: 1 }}>
            {/*
              Once a test drive is booked, the button says so and opens it.

              It used to read "Test Drive" and route to the booking form
              regardless, so the screen never acknowledged a booking the
              customer had already made — and with no duplicate guard on the
              API, tapping again quietly created a second booking and a second
              sales lead for one customer's one intention.
            */}
            {bookedTestDrive ? (
              <PrimaryButton
                label={tr('shop.testDriveBooked')}
                icon="checkmark-circle"
                onPress={() =>
                  bookedTestDrive.leadId
                    ? router.push({
                        pathname: '/lead/[id]',
                        params: { id: bookedTestDrive.leadId, kind: 'testDrive' },
                      })
                    : // Pre-dates lead linking: there is no tracker to open, so
                      // send them to the list, which at least shows the date.
                      router.push('/(tabs)/bookings')
                }
              />
            ) : (
              <PrimaryButton
                label={tr('shop.testDrive')}
                icon="car-sport"
                disabled={salesActionsDisabled}
                onPress={() =>
                  requireAccount('testDrive', () => router.push(`/book-test-drive?vehicleId=${v.id}`))
                }
              />
            )}
          </View>
        </View>
      </View>

      <TestDriveModal
        visible={sale === 'reserve'}
        mode="reserve"
        vehicle={v}
        onClose={() => {
          setSale(null);
          reloadReservations();
          reload();
        }}
      />
      <QuoteModal visible={quoteOpen} vehicle={v} onClose={() => setQuoteOpen(false)} />
    </View>
  );
}

function DetailLoading() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <Skeleton height={340} radius={0} />
      <View style={{ padding: spacing.screenH, gap: 14 }}>
        <Skeleton height={28} width="60%" />
        <Skeleton height={16} width="40%" />
        <View style={{ height: spacing.md }} />
        <Skeleton height={80} />
        <Skeleton height={80} />
      </View>
    </View>
  );
}

function DetailError({ message }: { message?: string }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: 'transparent', paddingTop: insets.top + 60, paddingHorizontal: spacing.screenH }}>
      <Pressable onPress={() => router.back()} style={{ marginBottom: 20 }}>
        <Ionicons name="arrow-back" size={24} color={t.colors.textPrimary} />
      </Pressable>
      <Txt variant="titleLarge">{tr('shop.loadError')}</Txt>
      <Txt tone="secondary" style={{ marginTop: 8 }}>
        {message ?? 'Please check your connection and try again.'}
      </Txt>
    </View>
  );
}

function CircleBtn({ icon, onPress, tint }: { icon: keyof typeof Ionicons.glyphMap; onPress: () => void; tint?: string }) {
  return (
    <Pressable onPress={onPress} style={styles.circle}>
      <Ionicons name={icon} size={20} color={tint ?? OVERLAY_CHIP_INK} />
    </Pressable>
  );
}

function ToolBtn({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return (
    <Pressable onPress={onPress} style={[styles.tool, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
      <View style={[styles.toolIcon, { backgroundColor: t.colors.primary + '14' }]}>
        <Ionicons name={icon} size={20} color={t.colors.primary} />
      </View>
      <Txt variant="titleSmall" style={{ marginTop: 8 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

/**
 * WAS A PLAIN `View`, so the message and call icons on the dealer card were
 * decorative — they looked exactly like buttons and did nothing when tapped.
 * Nothing was broken; nothing had ever been wired.
 *
 * `hitSlop` because a 36pt circle is under the 44pt minimum touch target, and
 * these sit at the bottom of a long scroll where a near-miss is easy.
 */
function RoundAction({
  icon,
  onPress,
  accessibilityLabel,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.roundAction,
        { backgroundColor: t.colors.primary + (pressed ? '2A' : '14') },
      ]}
    >
      <Ionicons name={icon} size={20} color={t.colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topbar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  circle: { width: 40, height: 40, borderRadius: 20, backgroundColor: OVERLAY_CHIP, alignItems: 'center', justifyContent: 'center' },
  sheet: { marginTop: -24, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.screenH, paddingTop: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  ratingPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
  verified: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  specCard: { width: (width - spacing.screenH * 2 - 12) / 2, flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: radius.md, borderWidth: 1 },
  specIcon: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  features: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  feature: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, borderWidth: 1 },
  tool: { flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  toolIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  owner: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.xl },
  ownerAvatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  roundAction: { width: 42, height: 42, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  bottombar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.screenH, paddingTop: spacing.md, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  availChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
});
