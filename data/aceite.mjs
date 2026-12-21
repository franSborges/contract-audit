import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const seed = JSON.parse(readFileSync(new URL('origens.json', import.meta.url), 'utf8'))
const mode = process.argv[2] ?? 'dados'
const port = process.env.PORTA_BFF ?? process.env.PORT ?? '3001'
assert.match(port, /^\d{1,5}$/)
const base = 'http://127.0.0.1:' + port
const ok = label => console.log('✓ ' + label)
const iso = date => date.split('/').reverse().join('-')
const cents = money => {
    assert.match(money, /^\d+\.\d{2}$/)
    return Number(money.replace('.', ''))
}

const source = id => seed.tb_anexos_ged.find(row => row.id_anexo === id).conteudo_extraido_txt
const truth = {
    'B-101': ['C-100', 1, 'G-101', 100000, 120000, 20000],
    'B-102': ['C-100', 2, 'G-102', 24000, 24000, 0],
    'B-201': ['C-200', 3, 'G-201', 32000, 36000, 4000]
}

function checkData() {
    for (const [id, [contract, seq, ged, expected, billed, difference]] of Object.entries(truth)) {
        const m = seed.tb_medicoes_campo.find(row => row.id_boletim === id)
        assert.equal(m.cd_contrato, contract)
        assert(seed.tb_contratos_mestre.some(c => c.cd_contrato === contract))
        const date = iso(m.dt_execucao_servico)
        const price = seed.tb_itens_lpu_origem.filter(p => p.cd_contrato === contract &&
            p.cd_item_servico === m.cd_item_servico && iso(p.dt_inicio_vigencia) <= date &&
            (!p.dt_fim_vigencia || iso(p.dt_fim_vigencia) >= date))
            .sort((a, b) => iso(b.dt_inicio_vigencia).localeCompare(iso(a.dt_inicio_vigencia)))[0]
        assert.equal(price.id_seq, seq)
        assert(source(ged).includes(price.vl_unitario.replace('.', ',')))
        const total = seed.tb_faturas_sap.filter(f => f.cd_contrato === contract && f.id_boletim_ref === id)
            .reduce((sum, f) => sum + (f.tp_movimento === 'ESTORNO' ? -1 : 1) * cents(f.vl_total_movimento), 0)
        const due = m.qtd_medida * cents(price.vl_unitario)
        assert.deepEqual([due, total, total - due], [expected, billed, difference])
        ok(id + ' • ' + ged + ' • diferença de R$ ' + (difference / 100).toFixed(2).replace('.', ','))
    }
}

async function request(path, token, body, status = 200, stream = false) {
    const method = body === undefined ? 'GET' : 'POST'
    const response = await fetch(base + path, {
        method, redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body)
    })
    assert.equal(response.status, status, method + ' ' + path + ' • esperado ' + status + ', recebido ' + response.status)
    if (stream) return response
    if (status >= 400) { await response.body?.cancel(); return }
    return response.json()
}

async function login(username) {
    const { accessToken } = await request('/auth/login', null, { username, password: process.env.PASSWORD_DEMO ?? process.env.SENHA_DEMO })
    assert.ok(typeof accessToken === 'string' && accessToken.length, 'Login sem accessToken')
    return accessToken
}

const detail = id => '/exceptions/' + encodeURIComponent(id)
const timeline = (c, m) => '/contracts/' + c + '/timeline?measurementId=' + m
const ask = '/contracts/C-100/ask'
const question = { measurementId: 'B-101', question: 'Qual preço valia na data de execução do boletim B-101 e qual cláusula o justifica?' }
const reject = { action: 'REJECT', reasonCode: 'EVIDENCIA_INSUFICIENTE', comment: 'Solicitar a planilha de medição assinada para reavaliar.' }

async function alertFor(token, contract, measurement) {
    const rows = await request('/exceptions', token)
    assert.ok(Array.isArray(rows), 'A listagem deve retornar um array neste exemplo')
    assert.equal(rows.length, 1, 'Com o seed inicial, deve existir um único alerta por regional')
    assert.equal(rows[0].contractId, contract)
    assert.equal(rows[0].measurementId, measurement)
    assert.ok(rows[0].id != null)
    return detail(rows[0].id)
}

async function checkAPI(north, south, reader, path) {
    await request('/exceptions', null, undefined, 401)
    const other = await alertFor(south, 'C-200', 'B-201')
    assert.notEqual(path, other)
    const data = await request(path, reader)
    assert.equal(data.executedAt, '2026-06-30')
    assert.equal(data.status, 'PENDING')
    for (const [field, value] of Object.entries({ expectedCents: 100000, billedCents: 120000, differenceCents: 20000 })) {
        assert.equal(data.calculation[field], value, field)
    }
    assert.equal(data.clause.sourceId, 'G-101')
    assert.equal(data.clause.text, source('G-101'))
    ok('Sessão, filas por regional, consulta do leitor, memória de cálculo e cláusula literal')
    for (const [measurement, version] of [['B-101', 'V1'], ['B-102', 'V2']]) {
        const result = await request(timeline('C-100', measurement), north)
        assert.equal(result.activeVersion, version)
        assert.deepEqual(result.events.map(x => [x.version, x.effectiveFrom]), [['V1', '2026-01-01'], ['V2', '2026-07-01']])
    }
    ok('Timeline antes do reajuste e no primeiro dia do novo preço')
    await request(other, north, undefined, 404)
    await request(path, south, undefined, 404)
    await request(timeline('C-100', 'B-101'), south, undefined, 404)
    await request(timeline('C-100', 'B-201'), north, undefined, 404)
    await request(path + '/draft', south, undefined, 404)
    await request(ask, south, question, 404)
    await request(ask, north, { ...question, measurementId: 'B-201' }, 404)
    ok('Acesso negado por ID em detalhe, timeline, minuta e Q&A, inclusive boletim de outro contrato')
}

async function checkAI(north, path) {
    const qa = await request(ask, north, question)
    assert.match(qa.answer, /\b100(?:[,.]00)?\b/)
    assert(qa.sourceIds.includes('G-101') && !qa.sourceIds.includes('G-201'))
    ok('Q&A informa o preço de junho e referencia a evidência do Norte')
    const start = performance.now()
    const draft = request(path + '/draft', north, undefined, 200, true)
        .then(async response => {
            assert.match(response.headers.get('content-type') || '', /text\/plain/i)
            const times = []
            for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
                if (chunk.trim()) times.push(performance.now() - start)
            }
            return times
        })
    const finance = request(path, north).then(data => {
        assert.equal(data.calculation.differenceCents, 20000)
        return performance.now() - start
    })
    const [times, ready] = await Promise.all([draft, finance])
    console.log('Financeiro em ' + Math.round(ready) + ' ms. Texto em ' + times.map(Math.round).join(', ') + ' ms.')
    assert(times.length >= 2 && times.at(-1) - times[0] > 50, 'Envie ao menos dois trechos em instantes diferentes')
    assert(ready < times[0], 'O financeiro deve chegar antes da minuta')
    assert(times[0] >= 4800 && times[0] <= 7000, 'Use latência simulada de 5 a 6 s. O teste inclui tolerância local.')
    ok('Minuta progressiva sem bloquear o financeiro pela API. Confira a tela separadamente.')
}

async function checkDecisions(north, south, reader, path) {
    const other = await alertFor(south, 'C-200', 'B-201')
    const url = path + '/decisions'
    await request(url, reader, reject, 403)
    await request(url, south, reject, 404)
    await request(url, north, { action: 'REJECT' }, 400)
    assert.equal((await request(path, north)).status, 'PENDING')
    ok('Leitor, outra regional e rejeição sem motivo não alteram o alerta')
    await request(url, north, reject, 201)
    const saved = await request(path, north)
    assert.equal(saved.status, 'REJECTED')
    assert.equal(saved.decision.reasonCode, reject.reasonCode)
    assert.equal(saved.decision.comment, reject.comment)
    assert.ok(saved.decision.decidedBy && Number.isFinite(Date.parse(saved.decision.decidedAt)))
    await request(url, north, { action: 'CONFIRM' }, 409)
    assert.equal((await request(path, north)).status, 'REJECTED')
    await request(other + '/decisions', south, { action: 'CONFIRM' }, 201)
    assert.equal((await request(other, south)).status, 'CONFIRMED')
    ok('Rejeição registrada com autor e data, duplicidade recusada e alerta do Sul confirmado')
}

try {
    assert(['dados', 'api', 'ia', 'decisoes'].includes(mode), 'Use dados, api, ia ou decisoes')
    if (mode === 'dados') checkData()
    else {
        const north = await login('auditor.norte')
        const path = await alertFor(north, 'C-100', 'B-101')
        if (mode === 'ia') await checkAI(north, path)
        else {
            const south = await login('auditor.sul')
            const reader = await login('leitor.norte')
            if (mode === 'api') await checkAPI(north, south, reader, path)
            else await checkDecisions(north, south, reader, path)
        }
    }
} catch (error) {
    console.error('Falha em ' + mode + ' • ' + error.message, error.cause?.message ?? '')
    if (error.actual !== undefined) console.error('Recebido:', error.actual, '| Esperado:', error.expected)
    process.exitCode = 1
}