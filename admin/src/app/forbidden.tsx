import Link from 'next/link';

import { Button } from '~/components/ui/button';
import { getSessionUser, homeRouteForRole } from '~/lib/assert-role';

export default async function ForbiddenPage() {
  const user = await getSessionUser();
  const homeHref = user ? homeRouteForRole(user.role) : '/login';

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Acesso negado
        </h1>
        <p className="text-muted-foreground">
          Você não tem permissão para acessar esta página.
        </p>
        <Button asChild className="min-h-[44px]">
          <Link href={homeHref}>Voltar</Link>
        </Button>
      </div>
    </div>
  );
}
