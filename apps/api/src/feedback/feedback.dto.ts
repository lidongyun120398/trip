import { Transform, TransformFnParams } from 'class-transformer';
import { IsIn, IsInt, IsString, Length, Max, MaxLength, Min, ValidateIf } from 'class-validator';

const trim = ({ value }: TransformFnParams) => typeof value === 'string' ? value.trim() : value;
const supplied = (_object: unknown, value: unknown) => value !== undefined;

export class RateItemDto {
  @IsInt()
  @Min(1)
  @Max(5)
  score!: number;

  @ValidateIf(supplied)
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  body?: string;

  @ValidateIf(supplied)
  @IsIn(['LOCAL', 'OUT_OF_TOWN'])
  identityTag?: 'LOCAL' | 'OUT_OF_TOWN';
}

export class CreateExperienceDto {
  @Transform(trim)
  @IsString()
  @Length(1, 1000)
  body!: string;
}
