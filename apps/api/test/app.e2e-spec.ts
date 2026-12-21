import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { AppModule } from '../src/app.module';

describe('Rotas do AppModule', () => {
  let app: INestApplication<App>;
  const findMany = jest.fn();
  const create = jest.fn();
  const transaction = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        contract: { findMany },
        auditDecision: { create },
        $transaction: transaction,
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(() => {
    expect(transaction).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('deixa o status público', () =>
    request(app.getHttpServer())
      .get('/')
      .expect(200, { service: 'contract-audit', status: 'ok' }));

  it('exige o token para consultar a fila', () =>
    request(app.getHttpServer()).get('/exceptions').expect(401));

  it('bloqueia o leitor antes de tentar gravar uma decisão', async () => {
    const token = await app.get(JwtService).signAsync({
      sub: 'leitor-teste',
      regionalCode: 'NORTE',
      role: 'READER',
    });
    await request(app.getHttpServer())
      .post('/exceptions/B-101/decisions')
      .set('Authorization', 'Bearer ' + token)
      .send({ action: 'CONFIRM' })
      .expect(403);
  });
});
