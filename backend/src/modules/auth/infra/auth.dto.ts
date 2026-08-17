import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginBodyDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

export class ChangePasswordBodyDto {
  @IsString()
  @MinLength(1)
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  newPassword!: string;
}

export class GoogleLoginBodyDto {
  @IsString()
  @MinLength(1)
  idToken!: string;
}
