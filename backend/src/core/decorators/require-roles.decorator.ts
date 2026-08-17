import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

export const RequireRoles = (
  ...roles: string[]
): MethodDecorator & ClassDecorator => SetMetadata(ROLES_KEY, roles);
