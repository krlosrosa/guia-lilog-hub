import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { IS_PUBLIC_KEY } from '~/core/decorators/public.decorator';
import { ROLES_KEY } from '~/core/decorators/require-roles.decorator';
import { RolesGuard } from '~/core/guards/roles.guard';

function createMockContext(options: {
  isPublic?: boolean;
  roles?: string[];
  user?: { sub: string; email: string; role: string };
}): ExecutionContext {
  const handler = function mockHandler(): void {
    return undefined;
  };
  const clazz = class MockController {};

  if (options.isPublic) {
    Reflect.defineMetadata(IS_PUBLIC_KEY, true, handler);
  }
  if (options.roles?.length) {
    Reflect.defineMetadata(ROLES_KEY, options.roles, handler);
  }

  return {
    getHandler: () => handler,
    getClass: () => clazz,
    switchToHttp: () => ({
      getRequest: () => ({ user: options.user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('allows @Public routes without a user', () => {
    const guard = new RolesGuard(new Reflector());
    const ctx = createMockContext({ isPublic: true });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('blocks protected routes without a user', () => {
    const guard = new RolesGuard(new Reflector());
    const ctx = createMockContext({});
    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
  });

  it('allows authenticated user on protected route without @RequireRoles', () => {
    const guard = new RolesGuard(new Reflector());
    const ctx = createMockContext({
      user: { sub: '1', email: 'a@b.com', role: 'SUPER_ADMIN' },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('blocks wrong role on @RequireRoles route', () => {
    const guard = new RolesGuard(new Reflector());
    const ctx = createMockContext({
      roles: ['SUPER_ADMIN'],
      user: { sub: '1', email: 'a@b.com', role: 'OTHER' },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('allows matching role on @RequireRoles route', () => {
    const guard = new RolesGuard(new Reflector());
    const ctx = createMockContext({
      roles: ['SUPER_ADMIN'],
      user: { sub: '1', email: 'a@b.com', role: 'SUPER_ADMIN' },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });
});

describe('envValidationSchema', () => {
  it('rejects missing DATABASE_URL', async () => {
    const { envValidationSchema } = await import(
      '~/core/config/env.validation'
    );
    const { error } = envValidationSchema.validate({
      JWT_ACCESS_SECRET: 'x'.repeat(32),
      REDIS_URL: 'redis://localhost:6379',
      CORS_ORIGINS: 'http://localhost:3000',
    });
    expect(error).toBeDefined();
  });
});
