import 'server-only';

import { redirect } from 'next/navigation';

import {
  countOwnerEstablishments,
  getEstablishmentOwnerMe,
} from '~/actions/establishment-owner.actions';
import { resolveOwnerJourneyRedirectForPath } from '~/features/establishment-owner/owner-journey-guards';

export async function assertOwnerJourneyAccess(pathname: string): Promise<void> {
  const [profile, establishmentsTotal] = await Promise.all([
    getEstablishmentOwnerMe(),
    countOwnerEstablishments(),
  ]);

  const redirectTo = resolveOwnerJourneyRedirectForPath(pathname, {
    profileComplete: profile.profileComplete,
    establishmentsTotal,
  });

  if (redirectTo) {
    redirect(redirectTo);
  }
}
