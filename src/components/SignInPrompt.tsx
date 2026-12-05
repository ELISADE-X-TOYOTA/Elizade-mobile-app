import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../theme/spacing';
import { useTheme } from '../theme/useTheme';
import { PrimaryButton } from './PrimaryButton';
import { Txt } from './Txt';

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  /** Optional heading shown above the card, e.g. the tab's own title. */
  heading?: string;
  /** Anything a guest can still use on this tab, shown under the card. */
  children?: ReactNode;
  /** Inline card inside an existing screen rather than a whole tab. */
  inline?: boolean;
}

/**
 * Shown in place of an account-only tab (or section) when nobody is signed
 * in. It says what the account unlocks and offers both ways in, so a guest is
 * never left looking at an empty screen.
 */
export function SignInPrompt({ icon, title, body, heading, children, inline }: Props) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const insets = useSafeAreaInsets();

  const card = (
    <View style={[styles.card, { backgroundColor: t.colors.surface, borderColor: t.colors.border }, t.shadows.soft]}>
      <LinearGradient colors={t.gradients.accent} style={styles.icon}>
        <Ionicons name={icon} size={30} color={t.colors.onAccent} />
      </LinearGradient>
      <Txt variant="titleLarge" center style={{ marginTop: spacing.lg }}>
        {title}
      </Txt>
      <Txt tone="secondary" center style={{ marginTop: spacing.sm }}>
        {body}
      </Txt>
      <View style={{ alignSelf: 'stretch', marginTop: spacing.xl, gap: spacing.sm }}>
        <PrimaryButton label={tr('guest.signIn')} icon="log-in-outline" onPress={() => router.push('/(auth)/login')} />
        <PrimaryButton
          label={tr('guest.createAccount')}
          icon="person-add-outline"
          variant="outline"
          onPress={() => router.push('/(auth)/register')}
        />
      </View>
    </View>
  );

  if (inline) return card;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: 'transparent' }}
      contentContainerStyle={{
        paddingTop: insets.top + spacing.md,
        paddingHorizontal: spacing.screenH,
        paddingBottom: 140,
        gap: spacing.lg,
      }}
      showsVerticalScrollIndicator={false}
    >
      {heading ? <Txt variant="headlineMedium">{heading}</Txt> : null}
      <View style={styles.center}>{card}</View>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  card: { alignItems: 'center', padding: spacing.xl, borderRadius: 24, borderWidth: 1 },
  icon: { width: 68, height: 68, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
