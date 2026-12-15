import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsISO8601, IsNumber, IsUUID, Max, Min, ValidateIf } from 'class-validator';

export class DevicesQueryDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['active', 'disabled', 'retired'])
  status?: string;

  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => value === 'true' ? true : value === 'false' ? false : value)
  @IsBoolean()
  available?: boolean;
}

export class DeviceTelemetryQueryDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsISO8601()
  from?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsISO8601()
  to?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit = 200;
}

export class DeviceRelayCommandDto {
  @IsIn(['manual', 'auto'])
  mode!: 'manual' | 'auto';

  @ValidateIf((dto: DeviceRelayCommandDto) => dto.mode === 'manual')
  @IsIn(['on', 'off'])
  state?: 'on' | 'off';

  @ValidateIf((dto: DeviceRelayCommandDto) => dto.mode === 'manual' && dto.duration_seconds !== undefined && dto.duration_seconds !== null)
  @IsInt()
  @Min(1)
  @Max(1800)
  duration_seconds?: number | null;
}

export class DeviceTemperatureConfigDto {
  // null explicitly expects an idle device. Older clients omit the field.
  @ValidateIf((_, value) => value != null) @IsUUID()
  trip_id?: string | null;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(-40)
  @Max(60)
  target_min!: number;

  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(-40)
  @Max(60)
  target_max!: number;
}

