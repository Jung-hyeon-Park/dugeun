import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

/**
 * persona 는 JSONB 로 저장되는 자유 형식 객체.
 * 권장 키: personality, hobbies, speechStyle, background, relationship, likes, dislikes
 */
export class CreateCharacterDto {
  @IsString()
  @MaxLength(30)
  name: string;

  @IsObject()
  @IsOptional()
  persona?: Record<string, unknown>;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  greeting?: string;

  @IsUrl()
  @IsOptional()
  avatarUrl?: string;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;
}

export class UpdateCharacterDto {
  @IsString()
  @MaxLength(30)
  @IsOptional()
  name?: string;

  @IsObject()
  @IsOptional()
  persona?: Record<string, unknown>;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  greeting?: string;

  @IsUrl()
  @IsOptional()
  avatarUrl?: string;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;
}
