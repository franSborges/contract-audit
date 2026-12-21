import 'dotenv/config';

import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { accessGuards } from './auth/access.guards';
import { ExceptionsController } from './exceptions/exceptions.controller';
import { ExceptionsService } from './exceptions/exceptions.service';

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
    PrismaModule,
  ],
  controllers: [AppController, AuthController, ExceptionsController],
  providers: [AppService, AuthService, ExceptionsService, ...accessGuards],
})
export class AppModule {}
