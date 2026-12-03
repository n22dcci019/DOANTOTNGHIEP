import { Type } from 'class-transformer';
import { IsIn, IsInt, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export class AlertVersionDto {
  @IsInt() @Min(1)
  version!: number;
}

export class ResolveAlertDto extends AlertVersionDto {
  @IsString() @Matches(/\S/u)
  resolution_note!: string;
}

export class AlertsQueryDto {
  @ValidateIf((_, value) => value !== undefined) @IsIn(['open', 'acknowledged', 'resolved'])
  status?: string;
}

export class NotificationsQueryDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;

  @ValidateIf((_, value) => value !== undefined) @IsString() @MaxLength(512)
  cursor?: string;
}

export class ReadNotificationDto {}
