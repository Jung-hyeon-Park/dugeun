import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class UpdateMeDto {
  @IsString()
  @Length(2, 10, { message: '닉네임은 2~10자로 입력해 주세요.' })
  nickname: string;
}

export class WithdrawDto {
  @IsString()
  @MaxLength(300)
  @IsOptional()
  reason?: string;
}
