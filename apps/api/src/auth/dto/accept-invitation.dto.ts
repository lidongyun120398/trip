import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

export class AcceptInvitationDto {
  @IsString()
  @Matches(/^[a-f0-9]{48}$/)
  token!: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(2, 50)
  displayName!: string;

  @IsString()
  @Length(8, 128)
  @Matches(/\S/)
  password!: string;
}
