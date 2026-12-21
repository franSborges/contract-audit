import { Controller, Get, Req } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomBytes } from 'node:crypto';
import { accessGuards, Public, Roles } from './access.guards';
import type { AuthRequest } from './access.guards';


@Controller()
class TestController {
  @Public()
  @Get('publica')
  publicRoute() {
    return { ok: true };
  }

  @Get('perfil')
  profile(@Req() req: AuthRequest) {
    return req.user;
  }

  @Roles('AUDITOR')
  @Get('auditoria')
  audit() {
    return { ok: true };
  }
}

describe('Autenticação e perfis', () => {
  let app: INestApplication;
  let jwt: JwtService;
  let base: string;
  const reader = { sub: 'leitor-1', role: 'READER', regionalCode: 'NORTE' };
  const auditor = { sub: 'auditor-1', role: 'AUDITOR', regionalCode: 'NORTE' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: randomBytes(32),
          signOptions: { algorithm: 'HS256', expiresIn: '1h' },
          verifyOptions: { algorithms: ['HS256'] },
        }),
      ],
      controllers: [TestController],
      providers: [...accessGuards],
    }).compile();

    app = moduleRef.createNestApplication();
    jwt = app.get(JwtService);
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  function get(path: string, token?: string) {
    return fetch(base + path, {
      headers: token ? { Authorization: 'Bearer ' + token } : {},
      signal: AbortSignal.timeout(3000),
    });
  }

  it('libera a rota pública sem token', async () => {
    expect((await get('/publica')).status).toBe(200);
  });

  it('retorna 401 sem token em uma rota restrita', async () => {
    expect((await get('/auditoria')).status).toBe(401);
  });

  it('retorna 401 para um token inválido', async () => {
    expect((await get('/perfil', 'invalido')).status).toBe(401);
  });

  it('retorna 401 para um token expirado', async () => {
    const token = jwt.sign(auditor, { expiresIn: -60 });
    expect((await get('/perfil', token)).status).toBe(401);
  });

  it('retorna 401 para uma sessão sem regional', async () => {
    const token = jwt.sign({ sub: auditor.sub, role: auditor.role });
    expect((await get('/perfil', token)).status).toBe(401);
  });

  it('entrega ao controller a identidade do leitor autenticado', async () => {
    const response = await get('/perfil', jwt.sign(reader));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(reader);
  });

  it('retorna 403 quando o leitor tenta acessar a rota de auditor', async () => {
    expect((await get('/auditoria', jwt.sign(reader))).status).toBe(403);
  });

  it('libera a rota de auditor para o perfil AUDITOR', async () => {
    expect((await get('/auditoria', jwt.sign(auditor))).status).toBe(200);
  });
});
