import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_NOT_NULL_VIOLATION = '23502';
const PG_INVALID_TEXT_REPRESENTATION = '22P02';

function getPgErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  ) {
    return (error as { code: string }).code;
  }

  return undefined;
}

export function handleDbError(error: unknown): never {
  const code = getPgErrorCode(error);

  switch (code) {
    case PG_UNIQUE_VIOLATION:
      throw new ConflictException({
        message: 'Resource already exists',
        reason: 'RESOURCE_ALREADY_EXISTS',
      });
    case PG_FOREIGN_KEY_VIOLATION:
      throw new BadRequestException({
        message: 'Foreign key constraint violated',
        reason: 'FK_CONSTRAINT',
      });
    case PG_NOT_NULL_VIOLATION:
      throw new BadRequestException({
        message: 'Missing required field',
        reason: 'MISSING_REQUIRED_FIELD',
      });
    case PG_INVALID_TEXT_REPRESENTATION:
      throw new BadRequestException({
        message: 'Invalid identifier',
        reason: 'INVALID_IDENTIFIER',
      });
    default:
      throw error;
  }
}
