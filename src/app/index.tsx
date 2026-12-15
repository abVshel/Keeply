import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';

import { hasPendingScanDraft } from '@/services/scanDraftService';

/**
 * Redirects to Home, unless a scan was in flight / staged when the app was killed or
 * recreated by Android (e.g. while the external ML Kit scanner Activity was open) —
 * in which case the user is sent back to the Scan tab to continue.
 */
export default function IndexRedirect() {
  const [target, setTarget] = useState<'/(tabs)/home' | '/(tabs)/scan' | null>(null);

  useEffect(() => {
    let active = true;
    hasPendingScanDraft()
      .then((pending) => active && setTarget(pending ? '/(tabs)/scan' : '/(tabs)/home'))
      .catch(() => active && setTarget('/(tabs)/home'));
    return () => {
      active = false;
    };
  }, []);

  if (!target) {
    return null;
  }
  return <Redirect href={target} />;
}
