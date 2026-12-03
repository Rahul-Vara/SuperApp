import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateTrackingEventDto {
  @IsString()
  @MinLength(2)
  stepKey!: string;

  @IsString()
  @MinLength(2)
  title!: string;

  @IsString()
  @MinLength(2)
  description!: string;

  @IsOptional()
  @IsString()
  locationLabel?: string;
}

