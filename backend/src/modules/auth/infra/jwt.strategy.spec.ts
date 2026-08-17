import { ConfigService } from '@nestjs/config';

import { JwtStrategy } from '~/modules/auth/infra/jwt.strategy';

describe('JwtStrategy', () => {
  it('maps JWT payload to authenticated user', () => {
    const configService = {
      getOrThrow: () => 'test-jwt-access-secret-min-32-chars!!',
    } as unknown as ConfigService;

    const strategy = new JwtStrategy(configService);

    expect(
      strategy.validate({
        sub: 'uuid',
        email: 'admin@example.com',
        role: 'SUPER_ADMIN',
      }),
    ).toEqual({
      sub: 'uuid',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
    });
  });
});
