import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { AuthModule } from './auth/auth.module';
import { GuidesModule } from './guides/guides.module';
import { FeedbackModule } from './feedback/feedback.module';
import { PhotosController } from './photos.controller';

@Controller()
class HealthController {
  constructor(private readonly database: PrismaService) {}

  @Get('health')
  async health() {
    await this.database.$queryRaw`SELECT 1`;
    return { ok: true };
  }
}

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, AuthModule, GuidesModule, FeedbackModule],
  controllers: [HealthController, PhotosController],
})
export class AppModule {}
