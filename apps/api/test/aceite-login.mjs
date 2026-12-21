import assert from 'node:assert/strict';
import test from 'node:test';
import { JwtService } from '@nestjs/jwt';

const port = process.env.PORT ?? '3001';
const password = process.env.PASSWORD_DEMO;
const secret = process.env.JWT_SECRET;

assert.match(port, /^\d{1,5}$/, 'Defina uma porta local válida');
assert.ok(password, 'Defina PASSWORD_DEMO no .env da API');
assert.ok(secret, 'Defina JWT_SECRET no .env da API');

const jwt = new JwtService({
    secret,
    verifyOptions: {
        algorithms: ['HS256'],
    },
});

async function login(body, expectedStatus) {
    const response = await fetch(
        'http://127.0.0.1:' + port + '/auth/login',
        {
            method: 'POST',
            redirect: 'error',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(10000),
        },
    );

    assert.equal(
        response.status,
        expectedStatus,
        'Status HTTP inesperado no login',
    );

    return response.json();
}

const accounts = [
    ['auditor.norte', 'AUDITOR', 'NORTE'],
    ['leitor.norte', 'READER', 'NORTE'],
    ['auditor.sul', 'AUDITOR', 'SUL'],
];

for (const [username, role, regionalCode] of accounts) {
    test(
        username + ' recebe um token válido com o perfil e a regional corretos',
        async () => {
            const result = await login({ username, password }, 200);

            assert.deepEqual(Object.keys(result), ['accessToken']);

            assert.ok(
                typeof result.accessToken === 'string' &&
                result.accessToken.length > 0,
            );

            const payload = await jwt.verifyAsync(result.accessToken);

            assert.ok(
                typeof payload.sub === 'string' &&
                payload.sub.length > 0,
            );

            assert.equal(payload.role, role);
            assert.equal(payload.regionalCode, regionalCode);

            assert.ok(
                Number.isInteger(payload.iat) &&
                Number.isInteger(payload.exp),
            );

            assert.equal(payload.exp - payload.iat, 3600);

            assert.ok(
                !('password' in payload) &&
                !('passwordHash' in payload),
            );
        },
    );
}

const credentials = {
    username: 'leitor.norte',
    password,
};

test('senha incorreta e usuário inexistente recebem o mesmo erro 401', async () => {
    const wrong = password === 'valor-invalido'
        ? 'outra-senha'
        : 'valor-invalido';

    const a = await login(
        { ...credentials, password: wrong },
        401,
    );

    const b = await login(
        { username: 'conta.inexistente', password },
        401,
    );

    assert.ok(a.message && a.message === b.message);

    assert.ok(
        !('accessToken' in a) &&
        !('accessToken' in b),
    );
});

test('senha ausente recebe 400', async () => {
    await login({ username: credentials.username }, 400);
});

test('o cliente não pode escolher o perfil', async () => {
    await login(
        { ...credentials, role: 'AUDITOR' },
        400,
    );
});

test('o cliente não pode escolher a regional', async () => {
    await login(
        { ...credentials, regionalCode: 'SUL' },
        400,
    );
});