import {
  registerDecorator,
  type ValidationOptions,
} from 'class-validator';

import { isValidTicketUrl } from '~/modules/cinema-agenda/domain/cinema-url.util';

export function IsOptionalHttpUrl(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (object: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isOptionalHttpUrl',
      target: object.constructor,
      propertyName: String(propertyName),
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (value === null || value === undefined || value === '') {
            return true;
          }

          if (typeof value !== 'string') {
            return false;
          }

          return isValidTicketUrl(value);
        },
      },
    });
  };
}
