import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { cargoContexts, type CargoContext } from './cargo-temperature.js';

export class VoiceQueryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  text!: string;

  @IsOptional()
  @IsUUID()
  trip_id?: string;

  @IsOptional()
  @IsUUID()
  shipment_id?: string;

  @IsOptional()
  @Matches(/^[a-zA-Z0-9_-]{1,48}$/)
  context_device_code?: string;

  @IsOptional()
  @IsIn(cargoContexts)
  context_cargo?: CargoContext;
}
