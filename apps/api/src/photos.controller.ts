import {
  BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch, Post,
  StreamableFile, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsString, Matches, ValidateIf } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { AdminGuard } from './auth/guards/admin.guard';
import { PrismaService } from './prisma/prisma.service';

const photoPath = /^[/]api[/]photos[/][a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}[.]webp$/;
class CoverDto {
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @Matches(photoPath)
  coverUrl!: string | null;
}

@Controller()
export class PhotosController {
  private readonly directory = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');

  constructor(private readonly database: PrismaService) {}

  @Post('photos')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 0 } }))
  async upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file?.buffer.length) throw new BadRequestException('请选择照片');
    let image: Buffer;
    try {
      const input = sharp(file.buffer, { limitInputPixels: 40_000_000 });
      const { format } = await input.metadata();
      if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error();
      image = await input.rotate().resize(2048, 2048, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
    } catch {
      throw new BadRequestException('请选择有效的 JPG、PNG 或 WebP 照片（不超过 4000 万像素）');
    }
    const filename = randomUUID() + '.webp';
    await mkdir(this.directory, { recursive: true });
    await writeFile(join(this.directory, filename), image, { flag: 'wx' });
    return { photoUrl: '/api/photos/' + filename };
  }

  @Get('photos/:filename')
  async read(@Param('filename') filename: string) {
    if (!photoPath.test('/api/photos/' + filename)) throw new NotFoundException('未找到照片');
    const image = await readFile(join(this.directory, filename)).catch(() => { throw new NotFoundException('未找到照片'); });
    return new StreamableFile(image, { type: 'image/webp' });
  }

  @Patch('guides/:slug/cover')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async cover(@Param('slug') slug: string, @Body() dto: CoverDto) {
    const result = await this.database.guide.updateMany({ where: { slug, published: true }, data: { coverUrl: dto.coverUrl } });
    if (!result.count) throw new NotFoundException('未找到攻略');
    return { coverUrl: dto.coverUrl };
  }
}
