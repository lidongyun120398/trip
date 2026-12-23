import { ContentType, EntryStatus } from '@prisma/client';
import { Transform, TransformFnParams } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

const supplied = (_object: unknown, value: unknown) => value !== undefined;
const trim = ({ value }: TransformFnParams) => typeof value === 'string' ? value.trim() : value;

class ItemFieldsDto {
  @ValidateIf(supplied)
  @IsEnum(ContentType)
  type?: ContentType;

  @ValidateIf(supplied)
  @IsEnum(EntryStatus)
  status?: EntryStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  districtCode?: number | null;

  @ValidateIf(supplied)
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  recommendedDishes?: string;

  @ValidateIf(supplied)
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  locationText?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[/]api[/]photos[/][a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}[.]webp$/)
  photoUrl?: string | null;
}

export class CreateItemDto extends ItemFieldsDto {
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  name!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 60)
  category!: string;
}

export class UpdateItemDto extends ItemFieldsDto {
  @ValidateIf(supplied)
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  name?: string;

  @ValidateIf(supplied)
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  category?: string;
}
