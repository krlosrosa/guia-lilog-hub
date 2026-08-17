import { User } from '~/modules/auth/domain/user.entity';

export abstract class UserRepository {
  abstract findByEmail(email: string): Promise<User | null>;

  abstract findById(id: string): Promise<User | null>;

  abstract save(user: User): Promise<User>;
}

export type IUserRepository = UserRepository;
