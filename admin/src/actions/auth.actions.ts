'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import {
  extractApiReason,
} from '~/lib/api-error';
import {
  apiMutateJson,
  apiRaw,
  BackendFetchError,
  readApiErrorPayload,
} from '~/lib/api-client';
import {
  clearAccessTokenCookie,
  clearMustChangePasswordCookie,
  setAccessTokenCookie,
  setMustChangePasswordCookie,
} from '~/lib/session-cookies';
import {
  BACKEND_UNAVAILABLE_MESSAGE,
  GENERIC_LOGIN_ERROR,
  LOGIN_LOCKED_MESSAGE,
} from '~/features/auth/auth.messages';
import { homeRouteForRole } from '~/lib/assert-role';

type AuthUserDto = {
  id: string;
  email: string;
  role: string;
  mustChangePassword: boolean;
};

type LoginSuccessBody = {
  accessToken: string;
  user: AuthUserDto;
};

type ChangePasswordSuccessBody = {
  user: AuthUserDto;
};

export async function loginAction(
  _prevState: ActionResult<void> | null,
  formData: FormData,
): Promise<ActionResult<void>> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    return actionFailure(GENERIC_LOGIN_ERROR, {
      reason: 'INVALID_CREDENTIALS',
      statusCode: 400,
    });
  }

  let response: Response;
  try {
    response = await apiRaw('/v1/auth/login', {
      method: 'POST',
      body: { email, password },
    });
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return actionFailure(BACKEND_UNAVAILABLE_MESSAGE, {
        reason: error.reason,
        statusCode: 503,
      });
    }
    throw error;
  }

  if (!response.ok) {
    const payload = await readApiErrorPayload(response);
    const reason = extractApiReason(payload);
    if (response.status === 429 && reason === 'LOGIN_LOCKED') {
      return actionFailure(LOGIN_LOCKED_MESSAGE, {
        reason: 'LOGIN_LOCKED',
        statusCode: 429,
      });
    }
    return actionFailure(GENERIC_LOGIN_ERROR, {
      reason: reason ?? 'INVALID_CREDENTIALS',
      statusCode: response.status,
    });
  }

  const body = (await response.json()) as LoginSuccessBody;
  const cookieStore = await cookies();
  setAccessTokenCookie(cookieStore, body.accessToken);
  setMustChangePasswordCookie(cookieStore, body.user.mustChangePassword);

  if (body.user.mustChangePassword) {
    redirect('/alterar-senha');
  }
  redirect(homeRouteForRole(body.user.role));
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  clearAccessTokenCookie(cookieStore);
  clearMustChangePasswordCookie(cookieStore);
  redirect('/login');
}

export async function changePasswordAction(
  _prevState: ActionResult<void> | null,
  formData: FormData,
): Promise<ActionResult<void>> {
  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');

  if (!currentPassword || !newPassword) {
    return actionFailure('Preencha todos os campos.', { reason: 'VALIDATION' });
  }

  if (newPassword.length < 8) {
    return actionFailure('A nova senha deve ter pelo menos 8 caracteres.', {
      reason: 'VALIDATION',
    });
  }

  let result: Awaited<
    ReturnType<typeof apiMutateJson<ChangePasswordSuccessBody>>
  >;
  try {
    result = await apiMutateJson<ChangePasswordSuccessBody>(
      '/v1/auth/change-password',
      'POST',
      { currentPassword, newPassword },
    );
  } catch (error) {
    if (error instanceof BackendFetchError) {
      return actionFailure(BACKEND_UNAVAILABLE_MESSAGE, {
        reason: error.reason,
        statusCode: 503,
      });
    }
    throw error;
  }

  if (!result.ok) {
    if (result.status === 401) {
      return actionFailure('Senha atual incorreta. Tente novamente.', {
        reason: 'INVALID_CREDENTIALS',
        statusCode: 401,
      });
    }
    return actionFailure('Não foi possível alterar a senha.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }

  const cookieStore = await cookies();
  setMustChangePasswordCookie(
    cookieStore,
    result.data.user.mustChangePassword,
  );
  redirect(homeRouteForRole(result.data.user.role));
}
