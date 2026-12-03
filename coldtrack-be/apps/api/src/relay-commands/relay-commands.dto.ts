import { IsIn, IsInt, Max, Min } from 'class-validator';

export class CreateRelayCommandDto {
  @IsIn(['on', 'off'])
  state!: 'on' | 'off';

  @IsInt() @Min(1) @Max(1800)
  duration_seconds: number = 600;

  @IsInt() @Min(1)
  version!: number;
}
