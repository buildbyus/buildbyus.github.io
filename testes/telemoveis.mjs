// Experimenta o monte de páginas com o dedo, num telemóvel emulado.
//   node testes/telemoveis.mjs android http://10.0.2.2:8000
//   node testes/telemoveis.mjs iphone http://localhost:8000
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const [qual, site] = process.argv.slice(2);
const espera = ms => new Promise(r => setTimeout(r, ms));

async function android() {
    const { _android } = await import('playwright');
    const [aparelho] = await _android.devices();
    await aparelho.shell('pm grant com.android.chrome android.permission.POST_NOTIFICATIONS'); // senão o Chrome tapa a página a pedi-la
    const contexto = await aparelho.launchBrowser();
    const p = contexto.pages()[0] || await contexto.newPage();
    const [largura, altura] = (await aparelho.shell('wm size')).toString().match(/(\d+)x(\d+)/).slice(1).map(Number);
    return {
        nome: `Android ${(await aparelho.shell('getprop ro.build.version.release')).toString().trim()}`,
        abrir: url => p.goto(url), avaliar: js => p.evaluate(js),
        // O dedo é do próprio Android, não do browser.
        dedo: async (x1, y1, x2, y2, ms = 180) => { await aparelho.shell(`input swipe ${[x1 * largura, y1 * altura, x2 * largura, y2 * altura].map(Math.round).join(' ')} ${ms}`); },
        foto: async f => { await writeFile(f, await aparelho.screenshot()); },
        fechar: () => aparelho.close()
    };
}

async function iphone() {
    const pedir = async (metodo, caminho, corpo) => {
        const r = await fetch(`http://localhost:4444${caminho}`, { method: metodo, body: corpo && JSON.stringify(corpo), headers: { 'Content-Type': 'application/json' } });
        const { value } = await r.json();
        if (!r.ok) throw new Error(`${metodo} ${caminho}: ${JSON.stringify(value)}`);
        return value;
    };
    const { sessionId, capabilities } = await pedir('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceType': 'iPhone' } } });
    const s = `/session/${sessionId}`;
    const avaliar = js => pedir('POST', `${s}/execute/sync`, { script: `return ${js}`, args: [] });
    return {
        nome: `iPhone, Safari ${capabilities.browserVersion}`,
        abrir: url => pedir('POST', `${s}/url`, { url }), avaliar,
        dedo: async (x1, y1, x2, y2) => {
            const [l, a] = await avaliar('[innerWidth, innerHeight]');
            const em = (x, y, duration) => ({ type: 'pointerMove', duration, origin: 'viewport', x: Math.round(x * l), y: Math.round(y * a) });
            await pedir('POST', `${s}/actions`, { actions: [{ type: 'pointer', id: 'dedo', parameters: { pointerType: 'touch' }, actions: [em(x1, y1, 0), { type: 'pointerDown', button: 0 }, em(x2, y2, 180), { type: 'pointerUp', button: 0 }] }] });
        },
        foto: async f => { execFileSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', f]); },
        fechar: () => pedir('DELETE', s)
    };
}

const t = await { android, iphone }[qual]();
console.log(t.nome);
const ate = async (js, certo, oque) => {
    let agora;
    for (let i = 0; i < 40; i++) { agora = await t.avaliar(js); if (agora === certo) { console.log(`ok  ${oque}`); return; } await espera(250); }
    assert.equal(agora, certo, oque);
};
const caminho = 'location.pathname';
try {
    await t.abrir(`${site}/p/ana/jogo/`);
    await ate("document.querySelectorAll('.paginas.prontas > article').length", 4, 'as quatro páginas juntaram-se');
    await t.avaliar("['touchstart', 'touchmove', 'touchend', 'touchcancel'].map(n => addEventListener(n, () => { window.toques = `${window.toques || ''} ${n}`; }, { passive: true })).length");
    // TEMP
    if (qual === 'android') for (const ms of [180, 180, 400, 800, 180]) {
        await t.abrir(`${site}/p/ana/jogo/`); await espera(2500);
        await t.avaliar("(() => { window.r = []; const z = performance.now(), n = () => Math.round(performance.now() - z); for (const e of ['touchstart','touchmove','touchend','touchcancel']) addEventListener(e, v => r.push([n(), e.slice(5), Math.round(v.changedTouches[0].clientX), Math.round(v.changedTouches[0].clientY)].join(' ')), { passive: true }); document.querySelector('.paginas').addEventListener('scroll', v => r.push(n() + ' s ' + Math.round(v.target.scrollLeft))); })()");
        await t.dedo(0.85, 0.6, 0.15, 0.6, ms); await espera(2500);
        console.log('RASTO', ms, await t.avaliar("JSON.stringify([location.pathname, r, matchMedia('(prefers-reduced-motion: reduce)').matches])"));
    }
    await t.abrir(`${site}/p/ana/jogo/`); await espera(2500);
    for (const destino of ['/p/rui/som/', '/p/rui/letra/', '/p/eva/arte/']) { await t.dedo(0.85, 0.6, 0.15, 0.6); await ate(caminho, destino, `deslizar para a esquerda leva a ${destino}`); await espera(500); }
    await t.dedo(0.15, 0.6, 0.85, 0.6);
    await ate(caminho, '/p/rui/letra/', 'deslizar para a direita volta atrás');
    await espera(500);
    await t.dedo(0.5, 0.8, 0.5, 0.3);
    await espera(1200);
    assert.ok(await t.avaliar('scrollY') > 50, 'deslizar para cima desce na página');
    assert.equal(await t.avaliar(caminho), '/p/rui/letra/');
    console.log('ok  deslizar para cima desce na página, sem mudar de página');
    const mal = "Math.abs(document.querySelector('article.atual').getBoundingClientRect().left - document.querySelector('.paginas').getBoundingClientRect().left) < 2";
    await ate(mal, true, 'a página fica encostada');
    await ate('document.documentElement.scrollWidth <= innerWidth', true, 'nada sai do ecrã');
    await t.abrir(`${site}/projects/`);
    await ate("document.querySelectorAll('.monte').length", 1, 'o monte aparece no menu');
} catch (erro) {
    console.log(await t.avaliar("JSON.stringify([window.toques, document.querySelector('.paginas')?.scrollLeft, innerWidth, innerHeight, scrollY])"));
    throw erro;
} finally {
    await t.foto(`${qual}.png`).catch(erro => console.log(erro.message));
    // TEMP
    const { default: sharp } = await import('sharp');
    console.log(`FOTO${(await sharp(`${qual}.png`).resize(360).jpeg({ quality: 50 }).toBuffer()).toString('base64')}FIM`);
    await t.fechar();
}
