import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsInt, IsNumber, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value;

export class UpdateProfileDto {
  @ValidateIf((_, value) => value !== undefined) @IsString() @MaxLength(200)
  full_name?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.replace(/\s/g, '') : value)
  @Matches(/^(?:\+84|0)\d{9,10}$/)
  phone?: string;

  @ValidateIf((_, value) => value !== undefined) @Transform(normalizeEmail) @IsEmail() @MaxLength(254)
  email?: string;

  @IsInt() @Min(1)
  version!: number;
}

export class CreateAccountDto {
  @Transform(normalizeEmail) @IsEmail() @MaxLength(254)
  email!: string;

  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @MinLength(1) @MaxLength(200)
  full_name!: string;

  @IsString() @MinLength(8) @MaxLength(128)
  password!: string;

  @IsString() @MinLength(1) @MaxLength(50)
  role!: string;
}

export class AuditLogsQueryDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;

  @ValidateIf((_, value) => value !== undefined) @IsString() @MaxLength(512)
  cursor?: string;
}

export class UpdateNotificationPreferencesDto {
  @IsBoolean()
  email!: boolean;

  @IsBoolean()
  sms!: boolean;

  @IsBoolean()
  temperature!: boolean;
}

export class UpdateTemperatureThresholdsDto {
  @IsNumber({ allowInfinity: false, allowNaN: false }) @Min(-25) @Max(25)
  defaultMin!: number;

  @IsNumber({ allowInfinity: false, allowNaN: false }) @Min(-25) @Max(25)
  defaultMax!: number;

  @IsNumber({ allowInfinity: false, allowNaN: false }) @Min(0.1) @Max(10)
  nearMargin!: number;

  @IsNumber({ allowInfinity: false, allowNaN: false }) @Min(0.2) @Max(10)
  criticalMargin!: number;

  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @MinLength(1) @MaxLength(500)
  reason!: string;
}
