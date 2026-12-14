import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsNumber, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export class TripVersionDto {
  @IsInt() @Min(1)
  version!: number;
}

export class TripNotesDto extends TripVersionDto {
  @IsString() @MaxLength(4000)
  driver_notes!: string;
}

export class TripProofDto {
  // Multipart fields arrive as strings; only the proof DTO coerces version.
  @Type(() => Number) @IsInt() @Min(1)
  version!: number;

  @ValidateIf((_, value) => value !== undefined) @IsString() @MaxLength(200)
  signed_by?: string;
}

export class TripGpsPointDto {
  @IsNumber() @Min(-90) @Max(90)
  lat!: number;

  @IsNumber() @Min(-180) @Max(180)
  lng!: number;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsNumber()
  temperature_c?: number | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsISO8601()
  recorded_at?: string;
}
