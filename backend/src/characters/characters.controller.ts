import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { CreateCharacterDto, UpdateCharacterDto } from './characters.dto.js';
import { CharactersService } from './characters.service.js';

@Controller('characters')
@UseGuards(JwtAuthGuard)
export class CharactersController {
  constructor(private readonly characters: CharactersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.characters.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCharacterDto) {
    return this.characters.create(user.id, dto);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.characters.findAccessible(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCharacterDto,
  ) {
    return this.characters.update(user.id, id, dto);
  }

  /** 이 캐릭터가 나에 대해 기억하는 것 (AI 서버가 대화에서 추출해 저장) */
  @Get(':id/memories')
  memories(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.characters.listMemories(user.id, id);
  }

  @Delete(':id/memories/:memoryId')
  @HttpCode(204)
  forget(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('memoryId', ParseUUIDPipe) memoryId: string,
  ) {
    return this.characters.deleteMemory(user.id, id, memoryId);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.characters.remove(user.id, id);
  }
}
