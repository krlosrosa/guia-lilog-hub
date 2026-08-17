import { redirect } from 'next/navigation';

import { getSessionUser, homeRouteForRole } from '~/lib/assert-role';
import { getMustChangePasswordFromCookies } from '~/lib/session-cookies';

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  if (await getMustChangePasswordFromCookies()) {
    redirect('/alterar-senha');
  }
  redirect(homeRouteForRole(user.role));
}
