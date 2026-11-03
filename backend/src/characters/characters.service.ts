import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCharacterDto, UpdateCharacterDto } from './characters.dto.js';

@Injectable()
export class CharactersService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.character.findMany({
      where: { OR: [{ ownerId: userId }, { isPublic: true }] },
      orderBy: { createdAt: 'desc' },
    });
  }

  create(userId: string, dto: CreateCharacterDto) {
    return this.prisma.character.create({
      data: {
        ...dto,
        persona: (dto.persona ?? {}) as Prisma.InputJsonObject,
        ownerId: userId,
      },
    });
  }

  /** 본인 소유이거나 공개 캐릭터만 조회 가능 */
  async findAccessible(userId: string, id: string) {
    const character = await this.prisma.character.findUnique({ where: { id } });
    if (!character) throw new NotFoundException();
    if (character.ownerId !== userId && !character.isPublic) {
      throw new ForbiddenException();
    }
    return character;
  }

  async update(userId: string, id: string, dto: UpdateCharacterDto) {
    await this.findOwned(userId, id);
    return this.prisma.character.update({
      where: { id },
      data: {
        ...dto,
        persona: dto.persona as Prisma.InputJsonObject | undefined,
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.findOwned(userId, id);
    await this.prisma.character.delete({ where: { id } });
  }

  async listMemories(userId: string, characterId: string) {
    await this.findAccessible(userId, characterId);
    return this.prisma.memory.findMany({
      where: { userId, characterId },
      orderBy: [{ importance: 'desc' }, { createdAt: 'desc' }],
      select: { id: true, content: true, importance: true, createdAt: true },
    });
  }

  async deleteMemory(userId: string, characterId: string, memoryId: string) {
    const { count } = await this.prisma.memory.deleteMany({
      where: { id: memoryId, userId, characterId },
    });
    if (!count) throw new NotFoundException();
  }

  private async findOwned(userId: string, id: string) {
    const character = await this.prisma.character.findUnique({ where: { id } });
    if (!character) throw new NotFoundException();
    if (character.ownerId !== userId) throw new ForbiddenException();
    return character;
  }
}
