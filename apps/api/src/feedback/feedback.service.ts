import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExperienceDto, RateItemDto } from './feedback.dto';

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async rate(itemId: string, dto: RateItemDto, user: CurrentUser) {
    if (user.role !== 'MEMBER' || !user.effectivePermissions.write) throw new ForbiddenException('仅受邀用户可评分');
    const item = await this.prisma.guideItem.findFirst({
      where: { id: itemId, guide: { published: true } }, select: { id: true }
    });
    if (!item) throw new NotFoundException('找不到这条攻略事项');
    const ratingKey = item.id + ':' + user.id;
    const rating = { score: dto.score, body: dto.body || null, identityTag: dto.identityTag ?? null };
    return this.prisma.feedback.upsert({
      where: { ratingKey },
      create: { ratingKey, entryId: item.id, authorId: user.id, kind: 'RATING', ...rating },
      update: { ...rating, deletedAt: null },
      omit: { ratingKey: true, deletedAt: true }
    });
  }

  async experience(itemId: string, dto: CreateExperienceDto, user: AuthUser) {
    if (user.role !== 'ADMIN') throw new ForbiddenException('仅管理员可以记录实地体验');
    return this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.guideItem.updateMany({
        where: { id: itemId, guide: { published: true } }, data: { status: 'VISITED' }
      });
      if (!count) throw new NotFoundException('找不到这条攻略事项');
      return transaction.feedback.create({
        data: { entryId: itemId, authorId: user.id, kind: 'EXPERIENCE', body: dto.body },
        omit: { ratingKey: true, deletedAt: true }
      });
    });
  }

  async remove(id: string) {
    const { count } = await this.prisma.feedback.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
    if (!count) throw new NotFoundException('找不到这条反馈');
    return { id, deleted: true };
  }
}
