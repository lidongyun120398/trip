import { AccessLevel } from '@prisma/client';
import { IsBoolean, IsEnum } from 'class-validator';

export class UpdateDelegationDto {
  @IsBoolean()
  enabled!: boolean;
}

export class UpdateAccessDto {
  @IsEnum(AccessLevel)
  accessLevel!: AccessLevel;
}
