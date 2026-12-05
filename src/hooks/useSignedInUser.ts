import { APP } from '../constants/app';
import { MOCK_USER } from '../data/mock';
import { UserProfile } from '../domain/types';
import { useStore } from '../store/useStore';

/**
 * The signed-in customer, or `null` for a guest.
 *
 * WHY THIS EXISTS: the tab screens used to read `currentUser ?? MOCK_USER`.
 * Whenever the store was empty the app rendered the DEMO customer's name,
 * email and vehicles as though someone were signed in. A plain `??` silently
 * substituted fake identity for missing identity. MOCK_USER survives only
 * where it is honest — the offline demo build, where there is no real account
 * by design.
 *
 * This hook used to redirect to login when there was no user. It no longer
 * does: browsing is open to guests (App Review guideline 5.1.1(v)), so a
 * `null` here means "show the guest version", not "leave the screen". Callers
 * must still handle `null` — that is what stops the old `??` coming back.
 */
export function useSignedInUser(): UserProfile | null {
  const user = useStore((s) => s.currentUser);
  if (user) return user;
  return APP.useMock ? MOCK_USER : null;
}
