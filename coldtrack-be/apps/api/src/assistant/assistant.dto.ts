import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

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
}
