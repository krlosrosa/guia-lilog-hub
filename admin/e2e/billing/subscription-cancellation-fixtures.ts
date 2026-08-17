import { expect, type Page } from '@playwright/test';

import {
  createOwnerCheckoutSession,
  fulfillHostedCheckoutSession,
} from './billing-helpers';

export async function activateOwnerBaseSubscription(
  ownerPage: Page,
  establishmentId: string,
  asaasSubscriptionId?: string,
): Promise<{ sessionId: string; asaasCheckoutId: string }> {
  const session = await createOwnerCheckoutSession(
    ownerPage,
    establishmentId,
    { intent: 'BASE_SUBSCRIPTION' },
  );

  await fulfillHostedCheckoutSession(ownerPage.request, {
    sessionId: session.sessionId,
    asaasCheckoutId: session.asaasCheckoutId,
    asaasSubscriptionId,
  });

  return session;
}

export async function openCancelDialogForFirstActiveRow(page: Page) {
  const cancelButton = page.getByRole('button', {
    name: /Cancelar assinatura/i,
  });

  await expect(cancelButton.first()).toBeVisible({ timeout: 15_000 });
  await cancelButton.first().click();

  const dialog = page.getByTestId('cancel-subscription-dialog');
  await expect(dialog).toBeVisible();

  return dialog;
}
