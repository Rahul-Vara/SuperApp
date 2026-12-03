import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { CategoryDomainKind, RegulatoryBody } from '@prisma/client';

export class ListCategoriesQueryDto {
  @IsOptional()
  @IsString()
  tree?: string;

  @IsOptional()
  @IsString()
  includeSubcategories?: string;

  @IsOptional()
  @IsString()
  includeHidden?: string;

  @IsOptional()
  @IsString()
  parentSlug?: string;
}

export class CreateCategoryDto {
  @IsString()
  @MinLength(2)
  slug!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @MinLength(5)
  description!: string;

  @IsString()
  iconName!: string;

  @IsOptional()
  @IsString()
  accentColor?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(50)
  commissionRate?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsString()
  parentId?: string | null;

  @IsOptional()
  @IsEnum(CategoryDomainKind)
  domainKind?: CategoryDomainKind;

  @IsOptional()
  @IsEnum(RegulatoryBody)
  regulatoryBody?: RegulatoryBody;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  description?: string;

  @IsOptional()
  @IsString()
  iconName?: string;

  @IsOptional()
  @IsString()
  accentColor?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(50)
  commissionRate?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsString()
  parentId?: string | null;

  @IsOptional()
  @IsEnum(CategoryDomainKind)
  domainKind?: CategoryDomainKind;

  @IsOptional()
  @IsEnum(RegulatoryBody)
  regulatoryBody?: RegulatoryBody;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];
}
