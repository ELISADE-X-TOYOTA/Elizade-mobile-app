import { router } from 'expo-router';
import { Alert } from 'react-native';
import { APP } from '../constants/app';
import i18n from '../i18n';
import { useStore } from '../store/useStore';

/*
  Browsing without an account.

  App Review rejected the app (guideline 5.1.1(v)) because it demanded
  registration before anyone could look at a car. Browsing the showroom,
  reading a vehicle's details, comparing cars and contacting Elizade are not
  account features, so they are open to everyone. Anything that acts on the
  customer's behalf — booking, reserving, saving, raising a ticket, warranty,
  their garage — still needs a signed-in customer, and asks for one at the
  moment it is needed rather than at the door.
*/

/** True when there is a customer to act for. The offline demo build always has one. */
export function isSignedIn(): boolean {
  return APP.useMock || !!useStore.getState().currentUser;
}

/** Reactive version of `isSignedIn` for render paths. */
export function useIsGuest(): boolean {
  const user = useStore((s) => s.currentUser);
  return !APP.useMock && !user;
}

export type SignInReason =
  | 'testDrive'
  | 'reserve'
  | 'watchlist'
  | 'alerts'
  | 'quote'
  | 'tradeIn'
  | 'ticket';

/**
 * Runs `action` for a signed-in customer; otherwise explains why an account is
 * needed and offers to sign in or register. Returns whether the action ran.
 */
export function requireAccount(reason: SignInReason, action?: () => void): boolean {
  if (isSignedIn()) {
    action?.();
    return true;
  }
  const t = i18n.t.bind(i18n);
  Alert.alert(t('guest.promptTitle'), t(`guest.reasons.${reason}`), [
    { text: t('guest.notNow'), style: 'cancel' },
    { text: t('guest.createAccount'), onPress: () => router.push('/(auth)/register') },
    { text: t('guest.signIn'), style: 'default', onPress: () => router.push('/(auth)/login') },
  ]);
  return false;
}
