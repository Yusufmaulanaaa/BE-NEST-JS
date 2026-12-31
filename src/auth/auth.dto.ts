import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @IsString() @MinLength(2) @MaxLength(60) name: string;
  @Transform(normalizeEmail) @IsEmail() email: string;
  @IsString() @MinLength(8) @MaxLength(72) password: string;
  @IsOptional() @IsIn(['client', 'lawyer']) role?: 'client' | 'lawyer';
}

export class LoginDto {
  @Transform(normalizeEmail) @IsEmail() email: string;
  @IsString() @MaxLength(72) password: string;
}

export class UpdateUserRoleDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsIn(['client', 'lawyer', 'admin']) role?: string;
  @IsOptional() @IsString() @MaxLength(500) photoUrl?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsString() @MaxLength(1000) bio?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(10) birthDate?: string;
}

export class VerifyLawyerDto {
  @IsOptional() @IsBoolean() verified?: boolean;
}
