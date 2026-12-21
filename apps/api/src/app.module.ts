import 'dotenv/config';

import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { PrismaService } from './prisma/prisma.service';

import { PrismaModule } from './prisma/prisma.module';

const secret = process.env.JWT_SECRET;

if (!secret || secret.trim().length < 32) {
  throw new Error('JWT_SECRET ausente ou inválido');
}

@Module({
  imports: [
    JwtModule.register({
      secret,
      signOptions: {
        algorithm: 'HS256',
        expiresIn: '1h',
      },
      verifyOptions: {
        algorithms: ['HS256'],
      },
    }),
    PrismaModule
  ],
  controllers: [AppController, AuthController],
  providers: [AppService, PrismaService, AuthService],
})

export class AppModule {}
