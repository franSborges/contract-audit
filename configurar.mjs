import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const files = ['.env', 'apps/api/.env'].map((name) => new URL(name, import.meta.url));
const existing = files.filter((file) => existsSync(file));
if (existing.length === 2) {
  console.log('Arquivos .env existentes preservados. Confira PASSWORD_DEMO e PORT na API.');
} else if (existing.length === 1) {
  console.error('Configuração parcial. Preserve o arquivo existente e complete o outro com o respectivo .env.example. Use a mesma senha no Postgres e na DATABASE_URL.');
  process.exitCode = 1;
} else {
  const dbPassword = randomBytes(18).toString('hex');
  const jwtSecret = randomBytes(48).toString('hex');
  const contents = files.map((file) => readFileSync(new URL(file.href + '.example'), 'utf8')
    .replace('__POSTGRES_PASSWORD__', dbPassword)
    .replace('__JWT_SECRET__', jwtSecret));
  files.forEach((file, i) => writeFileSync(file, contents[i], {flag:'wx',mode:0o600}));
  console.log('Ambiente local preparado. Use o PASSWORD_DEMO de apps/api/.env para as três contas de demonstração.');
}
