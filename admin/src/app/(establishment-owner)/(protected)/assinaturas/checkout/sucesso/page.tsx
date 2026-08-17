import { CheckoutReturnView } from '~/components/features/billing/CheckoutReturnView';
import { resolveCheckoutReturnSession } from '~/features/owner-billing/checkout-return-page';

type CheckoutReturnPageProps = {
  searchParams: Promise<{ session?: string }>;
};

export default async function CheckoutSucessoPage({
  searchParams,
}: CheckoutReturnPageProps) {
  const params = await searchParams;
  const resolved = await resolveCheckoutReturnSession(params.session);

  return (
    <CheckoutReturnView
      sessionId={resolved.sessionId}
      returnKind="sucesso"
      initialStatus={resolved.status}
    />
  );
}
