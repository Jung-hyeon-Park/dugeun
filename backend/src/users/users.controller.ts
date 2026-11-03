import { Body, Controller, Delete, Get, HttpCode, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { UpdateMeDto, WithdrawDto } from './users.dto.js';
import { UsersService } from './users.service.js';

@Controller('users/me')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.users.profile(user.id);
  }

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateMeDto) {
    return this.users.update(user.id, dto);
  }

  /** 회원 탈퇴 — 캐릭터·대화·기억까지 모두 삭제된다 */
  @Delete()
  @HttpCode(204)
  withdraw(@CurrentUser() user: AuthUser, @Body() dto: WithdrawDto) {
    return this.users.withdraw(user.id, dto.reason);
  }
}
