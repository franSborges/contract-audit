import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { startFixture } from './fixture.mjs';

const portArg = process.argv.indexOf('--port');
const port = portArg === -1 ? '3010' : process.argv[portArg + 1];
if (!port || !/^\d+$/.test(port)) throw new Error('Informe uma porta numérica após --port.');
const fixture = await startFixture();
const require = createRequire(import.meta.url);
console.log('DEMONSTRAÇÃO LOCAL · Respostas de IA simuladas. As decisões duram até encerrar o processo.');
const next = spawn(process.execPath, [
  require.resolve('next/dist/bin/next'), 'dev', '--hostname', '127.0.0.1', '--port', port,
], {
  stdio: 'inherit',
  env: { ...process.env, BFF_URL: fixture.url, CONTRACT_DEMO: '1' },
});
next.once('exit', code => { fixture.stop(); process.exitCode = code || 0; });
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => { fixture.stop(); next.kill(signal); });
}
