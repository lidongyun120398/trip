import { PrismaClient } from '@prisma/client';
import { isEmail } from 'class-validator';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hashPassword } from '../src/common/password';

type SeedEntry = { id: string; name: string; category: string; dishes: string; location: string; mentions: number; parts: number[] };
type SeedData = { entries: SeedEntry[]; districts: { code: number; name: string }[] };
const prisma = new PrismaClient();

async function main() {
  const file = join(__dirname, 'generated', 'guide-data.json');
  const { entries, districts } = JSON.parse(readFileSync(file, 'utf8')) as SeedData;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !isEmail(email) || !password || password.trim().length < 12 || password.length > 128) {
    throw new Error('请配置有效的 ADMIN_EMAIL 和 12–128 位 ADMIN_PASSWORD');
  }
  await prisma.$transaction(async database => {
    if (!await database.user.findFirst({ where: { role: 'ADMIN' } })) {
      await database.user.create({ data: {
        email, passwordHash: hashPassword(password), displayName: '攻略管理员', role: 'ADMIN', accessLevel: 'EDIT',
      } });
    }
    await database.setting.upsert({ where: { id: 'global' }, update: {}, create: { id: 'global' } });
    const province = await database.region.upsert({ where: { code: 350000 }, update: {},
      create: { code: 350000, name: '福建省', level: 'PROVINCE' } });
    const city = await database.region.upsert({ where: { code: 350600 }, update: {},
      create: { code: 350600, name: '漳州市', level: 'CITY', parentId: province.id } });
    await database.region.createMany({ skipDuplicates: true,
      data: districts.map(district => ({ ...district, level: 'DISTRICT', parentId: city.id })) });
    const guide = await database.guide.upsert({ where: { slug: 'zhangzhou' }, update: {},
      create: { slug: 'zhangzhou', title: '福建省漳州市旅行清单', provinceName: province.name, cityName: '漳州', cityCode: city.code } });
    const imported = await database.guideItem.createMany({ skipDuplicates: true,
      data: entries.map(entry => ({
        legacyKey: entry.id, guideId: guide.id, name: entry.name, category: entry.category,
        recommendedDishes: entry.dishes, locationText: entry.location,
        districtCode: districts.find(district => entry.location.includes(district.name))?.code,
        networkMentions: entry.mentions, sourceParts: entry.parts,
      })) });
    console.log('新增漳州事项：', imported.count);
  });
}

main().finally(() => prisma.$disconnect());
