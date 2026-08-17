import { notFound, redirect } from 'next/navigation';

import { getCheckoutSessionStatus } from '~/actions/checkout.actions';
import type { CheckoutSessionStatusDto } from '~/features/owner-billing/checkout.types';

export async function resolveCheckoutReturnSession(
  sessionId: string | undefined,
): Promise<{ sessionId: string; status: CheckoutSessionStatusDto }> {
  if (!sessionId) {
    redirect('/assinaturas');
  }

  const result = await getCheckoutSessionStatus({ sessionId });

  if (!result.ok) {
    notFound();
  }

  return { sessionId, status: result.data };
}
