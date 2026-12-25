import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const base64 = t => Buffer.from(t).toString('base64');
let pedidos, regras;
const servidor = http.createServer(async (q, r) => {
    let corpo = '';
    for await (const x of q) corpo += x;
    const p = { rota: `${q.method} ${q.url.slice(1)}`, chave: q.headers.authorization, corpo: corpo && JSON.parse(corpo) };
    pedidos.push(p);
    const [estado, dados] = regras(p.rota, p) || [404, { message: 'Not Found' }];
    r.writeHead(estado, { 'Content-Type': 'application/json' }).end(estado === 204 ? '' : JSON.stringify(dados ?? {}));
});
await new Promise(ok => servidor.listen(0, '127.0.0.1', ok));
process.env.API_GITHUB = `http://127.0.0.1:${servidor.address().port}`;
process.env.GITHUB_TOKEN = 'normal';
delete process.env.GITHUB_OUTPUT;
const { lerOrdem, tratar } = await import('../gerador/gerir.mjs');
test.after(() => servidor.close());

const P = 'repos/buildbyus/buildbyus.github.io';
const PAGINA = 'repos/buildbyus/.github/contents/profile/README.md';
const pagina = () => Buffer.from(pedidos.find(p => p.rota === `PUT ${PAGINA}`).corpo.content, 'base64').toString();
const normais = extra => (rota, p) => {
    const e = extra?.(rota, p);
    if (e) return e;
    if (rota === `GET ${P}/collaborators/chefe/permission`) return [200, { permission: 'admin' }];
    if (rota.startsWith(`GET ${P}/collaborators/`)) return [200, { permission: 'read' }];
    if (rota.toLowerCase() === 'get users/maria') return [200, { login: 'Maria', type: 'User' }];
    if (rota === 'POST repos/buildbyus/modelo/generate') return [201, {}];
    if (/^GET repos\/buildbyus\/Maria\/contents\//.test(rota)) return [200, { content: base64('{"github":"your-name"}'), sha: 'abc' }];
    if (/^PUT repos\/buildbyus\/Maria\/contents\//.test(rota)) return [200, {}];
    if (rota === 'PUT repos/buildbyus/Maria/collaborators/Maria') return [201, {}];
    if (rota === 'DELETE repos/buildbyus/Maria/collaborators/Maria') return [204];
    if (rota === 'GET repos/buildbyus/Maria/invitations') return [200, [{ id: 7, invitee: { login: 'maria' } }]];
    if (rota === 'DELETE repos/buildbyus/Maria/invitations/7') return [204];
    if (rota === `GET ${PAGINA}`) return [200, { content: base64('antes\n<!-- pessoas -->\nvelho\n<!-- /pessoas -->\ndepois'), sha: 'p1' }];
    if (rota === `PUT ${PAGINA}`) return [200, {}];
    if (rota.startsWith(`POST ${P}/issues/5/comments`) || rota === `PATCH ${P}/issues/5`) return [200, {}];
};
async function correr(dados, extra, pessoas = ['goncalo-floro'], projetos = {}) {
    pedidos = [];
    regras = normais(extra);
    const pasta = await mkdtemp(path.join(os.tmpdir(), 'gerir-'));
    await writeFile(path.join(pasta, 'aprovados.json'), JSON.stringify({ pessoas, projetos_bloqueados: ['a/b'], nao_mencionar: [] }));
    await mkdir(path.join(pasta, 'dados'));
    await writeFile(path.join(pasta, 'dados/estado.json'), JSON.stringify({ projetos }));
    const antes = process.cwd();
    process.chdir(pasta);
    try {
        const resultado = await tratar({ evento: 'issue_comment', acao: 'created', numero: 5, titulo: 'Access request', autorDoPedido: 'maria', quemEscreveu: 'chefe', texto: '/aprovar', chave: 'gestao', ...dados });
        const cru = await readFile('aprovados.json', 'utf8');
        return { resultado, aprovados: JSON.parse(cru), cru, rotas: pedidos.map(p => p.rota), resposta: pedidos.find(p => p.rota.startsWith(`POST ${P}/issues`))?.corpo.body };
    } finally { process.chdir(antes); process.exitCode = 0; }
}

test('ordens', () => {
    assert.deepEqual(lerOrdem('/aprovar'), { acao: 'aprovar', nome: null, invalido: false });
    assert.equal(lerOrdem('/Aprovar @Maria ').nome, 'Maria');
    assert.equal(lerOrdem('/remover maria').acao, 'remover');
    assert.equal(lerOrdem('Podes /aprovar isto?'), null);
    assert.equal(lerOrdem('/aprovar maria; rm -rf'), null);
    assert.equal(lerOrdem('/aprovar -x').invalido, true);
});

test('aprovar cria o repo, convida, põe na lista e fecha o pedido', async () => {
    const r = await correr();
    assert.equal(r.resultado, 'aprovar');
    assert.deepEqual(r.aprovados, { pessoas: ['goncalo-floro', 'Maria'], projetos_bloqueados: ['a/b'], nao_mencionar: [] });
    assert.match(r.cru, /"pessoas": \["goncalo-floro", "Maria"\],\n/);
    const criar = pedidos.find(p => p.rota.endsWith('generate'));
    assert.deepEqual([criar.corpo.owner, criar.corpo.name, criar.corpo.private, criar.chave], ['buildbyus', 'Maria', false, 'Bearer gestao']);
    assert.equal(pedidos.find(p => p.rota.includes('collaborators/Maria')).corpo.permission, 'push');
    assert.equal(Buffer.from(pedidos.find(p => p.rota.startsWith('PUT') && p.rota.includes('contents')).corpo.content, 'base64').toString(), '{"github":"Maria"}');
    assert.match(r.resposta, /buildbyus\/Maria\/invitations/);
    assert.ok(r.rotas.includes(`PATCH ${P}/issues/5`));
});

test('a página da organização mostra as pessoas, e uma falha aí não estraga a aprovação', async () => {
    await correr();
    assert.match(pagina(), /^antes\n<!-- pessoas -->\n<a href="https:\/\/github\.com\/goncalo-floro">.*\n<a href="https:\/\/github\.com\/Maria">.*\n<!-- \/pessoas -->\ndepois$/);
    await correr({ texto: '/remover @maria' }, null, ['goncalo-floro', 'Maria']);
    assert.ok(!pagina().includes('Maria') && !pagina().includes('velho'));
    const { log } = console;
    console.log = () => {}; // no GitHub, o aviso apareceria como se fosse verdadeiro
    const r = await correr({}, rota => rota === `GET ${PAGINA}` ? [403, { message: 'no' }] : null).finally(() => { console.log = log; });
    assert.equal(r.resultado, 'aprovar');
});

test('quem não manda não consegue aprovar', async () => {
    const r = await correr({ quemEscreveu: 'maria' });
    assert.equal(r.resultado, 'sem permissão');
    assert.deepEqual(r.aprovados.pessoas, ['goncalo-floro']);
    assert.equal(pedidos.length, 1);
    assert.ok(pedidos.every(p => p.chave === 'Bearer normal'));
});

test('repetir não estraga nada', async () => {
    const r = await correr({}, rota => rota === 'GET repos/buildbyus/Maria' ? [200, {}] : rota.endsWith('collaborators/Maria') ? [204] : null, ['goncalo-floro', 'maria']);
    assert.deepEqual(r.aprovados.pessoas, ['goncalo-floro', 'maria']);
    assert.ok(!r.rotas.some(x => x.includes('generate') || x.includes('Maria/contents')));
});

test('erros explicados', async () => {
    assert.match((await correr({ chave: '' })).resposta, /GESTAO_TOKEN/);
    assert.match((await correr({}, rota => rota.endsWith('generate') ? [403, { message: 'no' }] : null)).resposta, /Administration/);
    assert.match((await correr({ texto: '/aprovar @naoexiste' })).resposta, /naoexiste/);
    const reservado = await correr({ texto: '/aprovar modelo' }, rota => rota === 'GET users/modelo' ? [200, { login: 'modelo', type: 'User' }] : null);
    assert.match(reservado.resposta, /já é usado/);
    assert.deepEqual(reservado.aprovados.pessoas, ['goncalo-floro']);
    assert.match((await correr({ texto: '/remover' })).resposta, /remover @maria/);
});

test('convite: já aceite, à espera ou inexistente', async () => {
    const ver = p => rota => rota === 'GET repos/buildbyus/Maria/collaborators/Maria/permission' ? [200, { permission: p }] : rota === 'GET repos/buildbyus/Maria/invitations?per_page=100' ? [200, [{ id: 7, created_at: '2026-12-25T00:59:00Z', expired: false, invitee: { login: 'maria' } }]] : null;
    const lista = ['goncalo-floro', 'Maria'];
    const aceite = await correr({ texto: '/convite' }, ver('write'), lista);
    assert.match(aceite.resposta, /já aceitou/);
    assert.ok(!aceite.rotas.some(x => /^(PUT|DELETE|PATCH)/.test(x)));
    const espera = await correr({ texto: '/convite @maria' }, ver('read'), lista);
    assert.match(espera.resposta, /2026-12-25\), mas não tinha sido aceite/);
    assert.ok(espera.rotas.indexOf('DELETE repos/buildbyus/Maria/invitations/7') < espera.rotas.indexOf('PUT repos/buildbyus/Maria/collaborators/Maria'));
    assert.ok(espera.rotas.includes('DELETE repos/buildbyus/Maria/invitations/7'));
    const nenhum = await correr({ texto: '/convite' }, rota => rota.endsWith('invitations?per_page=100') ? [200, []] : null, lista);
    assert.match(nenhum.resposta, /Não havia nenhum convite/);
    assert.match((await correr({ texto: '/convite' })).resposta, /ainda não foi aprovado/);
    assert.equal((await correr({ texto: '/convite', quemEscreveu: 'maria' }, null, lista)).resultado, 'sem permissão');
});

test('remover', async () => {
    const r = await correr({ texto: '/remover @maria' }, null, ['goncalo-floro', 'Maria']);
    assert.deepEqual(r.aprovados.pessoas, ['goncalo-floro']);
    assert.ok(r.rotas.includes('DELETE repos/buildbyus/Maria/invitations/7'));
    assert.ok(!r.rotas.some(x => x === 'DELETE repos/buildbyus/Maria'));
});

test('um pedido novo recebe resposta, uma denúncia não', async () => {
    assert.equal((await correr({ evento: 'issues', acao: 'opened' })).resultado, 'recebido');
    assert.equal((await correr({ evento: 'issues', acao: 'opened', titulo: 'Report' })).resultado, 'nada');
    assert.equal(pedidos.length, 0);
});

test('esconder e mostrar uma página', async () => {
    for (const texto of ['/esconder maria/jogo', '/hide @Maria/Jogo/', '/esconder https://buildbyus.github.io/p/maria/jogo/']) assert.deepEqual(lerOrdem(texto), { acao: 'esconder', pagina: 'maria/jogo', invalido: false }, texto);
    const projetos = { 'maria/jogo': {}, 'rui/novo': { antigos: ['a/b'] } };
    const fazer = (texto, mais) => correr({ texto, chave: '', ...mais }, null, undefined, projetos);
    let r = await fazer('/esconder maria/jogo');
    assert.deepEqual([r.resultado, r.aprovados.projetos_bloqueados], ['esconder', ['a/b', 'maria/jogo']]);
    assert.match(r.resposta, /\/mostrar maria\/jogo/);
    r = await fazer('/esconder', { titulo: 'Report', corpoDoPedido: '### Project\n\nMaria/jogo\n\n### Why\n\nsim/nao' });
    assert.deepEqual(r.aprovados.projetos_bloqueados, ['a/b', 'maria/jogo'], 'numa denúncia sabe qual é');
    r = await fazer('/mostrar rui/novo');
    assert.deepEqual(r.aprovados.projetos_bloqueados, [], 'também encontra o nome antigo');
    for (const texto of ['/esconder', '/esconder nada/disto', '/mostrar maria/jogo', '/esconder ../x']) {
        r = await fazer(texto);
        assert.deepEqual([r.resultado, r.aprovados.projetos_bloqueados], ['erro', ['a/b']], texto);
    }
    assert.equal((await fazer('/esconder maria/jogo', { quemEscreveu: 'maria' })).resultado, 'sem permissão');
});
