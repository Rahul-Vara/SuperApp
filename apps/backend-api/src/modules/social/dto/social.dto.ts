import { IsArray, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateSocialPostDto {
  @IsString()
  @MinLength(3)
  title!: string;

  @IsString()
  @MinLength(4)
  caption!: string;

  @IsOptional()
  @IsString()
  format?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

