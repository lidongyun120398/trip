import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SESSION_TTL_SECONDS } from './auth.types';
import { AdminGuard } from './guards/admin.guard';
import { EditGuard } from './guards/edit.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET')?.trim();
        if (!secret || secret === 'local-development-secret' || secret === 'replace-this-in-production') {
          throw new Error('必须设置独立的 JWT_SECRET，不能使用示例密钥');
        }
        return {
          secret,
          signOptions: { algorithm: 'HS256', expiresIn: SESSION_TTL_SECONDS },
          verifyOptions: { algorithms: ['HS256'] }
        };
      }
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, AdminGuard, EditGuard],
  exports: [AuthService, JwtModule, JwtAuthGuard, AdminGuard, EditGuard]
})
export class AuthModule {}
