import { IsArray, IsEnum, IsString, MinLength } from 'class-validator';
import { IntegrationType } from '@superapp/types';

export class RegisterServiceModuleDto {
  @IsString()
  @MinLength(2)
  key!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  categorySlug!: string;

  @IsString()
  @MinLength(5)
  description!: string;

  @IsEnum(IntegrationType)
  integrationType!: IntegrationType;

  @IsString()
  routePath!: string;

  @IsString()
  apiPrefix!: string;

  @IsArray()
  @IsString({ each: true })
  capabilities!: string[];
}

