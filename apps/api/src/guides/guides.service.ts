import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ContentType, Feedback, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateItemDto, UpdateItemDto } from './guides.dto';

const labels: Record<ContentType, string> = { FOOD: '餐饮', LODGING: '住宿', ATTRACTION: '景点', TRANSPORT: '交通' };
const districtFields = { code: true, name: true } as const;

function feedbackSummary(rows: Pick<Feedback, 'kind' | 'score'>[]) {
  let ratingCount = 0;
  let ratingTotal = 0;
  let experienceCount = 0;
  for (const row of rows) {
    if (row.kind === 'EXPERIENCE') experienceCount++;
    if (row.kind === 'RATING' && row.score !== null) {
      ratingCount++;
      ratingTotal += row.score;
    }
  }
  return { ratingAverage: ratingCount ? ratingTotal / ratingCount : null, ratingCount, experienceCount };
}

@Injectable()
export class GuidesService {
  constructor(private readonly prisma: PrismaService) {}

  async citiesWithGuides() {
    const guides = await this.prisma.guide.findMany({ where: { published: true }, include: { entries: { select: { type: true } } } });
    return guides.map((guide) => ({ code: String(guide.cityCode), city: guide.cityName, province: guide.provinceName, guideSlug: guide.slug, itemCount: guide.entries.length, types: [...new Set(guide.entries.map((entry) => entry.type))] }));
  }

  async getBySlug(slug: string) {
    const guide = await this.prisma.guide.findUnique({
      where: { slug, published: true },
      include: {
        city: { select: { children: { where: { level: 'DISTRICT' }, select: districtFields, orderBy: { code: 'asc' } } } },
        entries: { select: { type: true } }
      }
    });
    if (!guide) throw new NotFoundException('找不到这份城市攻略');
    return {
      id: guide.id, slug: guide.slug, title: guide.title, coverUrl: guide.coverUrl,
      city: { code: String(guide.cityCode), name: guide.cityName, provinceName: guide.provinceName },
      districts: guide.city.children,
      types: Object.values(ContentType).map((value) => ({
        value, label: labels[value], count: guide.entries.filter((entry) => entry.type === value).length
      }))
    };
  }

  async listItems(slug: string) {
    const guide = await this.prisma.guide.findUnique({
      where: { slug, published: true },
      select: {
        entries: {
          orderBy: [{ networkMentions: 'desc' }, { name: 'asc' }, { id: 'asc' }],
          include: {
            district: { select: districtFields },
            feedback: { where: { deletedAt: null }, select: { kind: true, score: true } }
          }
        }
      }
    });
    if (!guide) throw new NotFoundException('找不到这份城市攻略');
    return { data: guide.entries.map(({ feedback, ...item }) => ({ ...item, feedbackSummary: feedbackSummary(feedback) })) };
  }

  async getItem(slug: string, itemId: string) {
    const item = await this.prisma.guideItem.findFirst({
      where: { id: itemId, guide: { slug, published: true } },
      include: {
        district: true,
        feedback: {
          where: { deletedAt: null }, orderBy: { createdAt: 'desc' },
          select: {
            id: true, authorId: true, kind: true, body: true, score: true, identityTag: true,
            createdAt: true, updatedAt: true, author: { select: { displayName: true } }
          }
        }
      }
    });
    if (!item) throw new NotFoundException('找不到这条攻略事项');
    return {
      ...item,
      networkEvidence: { totalMentions: item.networkMentions, bySource: Array.isArray(item.sourceParts) ? item.sourceParts : [] },
      feedbackSummary: feedbackSummary(item.feedback),
      feedback: item.feedback.map(({ author, ...row }) => ({ ...row, authorDisplayName: author.displayName }))
    };
  }

  private async prepareWrite(slug: string, dto: UpdateItemDto, user: AuthUser) {
    const { type, name, category, status, districtCode, recommendedDishes, locationText, photoUrl } = dto;
    if (photoUrl !== undefined && user.role !== 'ADMIN') throw new ForbiddenException('仅管理员可设置或移除事项照片');
    const data = { type, name, category, status, districtCode, recommendedDishes, locationText, photoUrl };
    if (Object.values(data).every((value) => value === undefined)) throw new BadRequestException('请提供要修改的事项字段');
    const guide = await this.prisma.guide.findUnique({
      where: { slug, published: true }, select: { id: true, cityCode: true }
    });
    if (!guide) throw new NotFoundException('找不到这份城市攻略');
    if (districtCode != null) {
      const district = await this.prisma.region.findFirst({
        where: { code: districtCode, level: 'DISTRICT', parent: { code: guide.cityCode } }, select: { id: true }
      });
      if (!district) throw new BadRequestException('请选择该城市下的区县');
    }
    return { guideId: guide.id, data };
  }

  async createItem(slug: string, dto: CreateItemDto, user: AuthUser) {
    const { guideId, data } = await this.prepareWrite(slug, dto, user);
    return this.prisma.guideItem.create({
      data: {
        ...data, guideId, legacyKey: randomUUID(), name: dto.name, category: dto.category,
        recommendedDishes: dto.recommendedDishes ?? '', locationText: dto.locationText ?? ''
      }
    });
  }

  async updateItem(slug: string, itemId: string, dto: UpdateItemDto, user: AuthUser) {
    const { guideId, data } = await this.prepareWrite(slug, dto, user);
    try {
      return await this.prisma.guideItem.update({ where: { id: itemId, guideId }, data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('找不到这条攻略事项');
      }
      throw error;
    }
  }
}
