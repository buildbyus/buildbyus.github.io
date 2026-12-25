// Vê se o GESTAO_TOKEN existe e tem as permissões certas, sem mudar nada e sem nunca o mostrar.
const chave = process.env.GESTAO_TOKEN;
const falhas = [];
const pedir = async (metodo, caminho, corpo) => {
    const r = await fetch(`https://api.github.com/${caminho}`, { method: metodo, headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'buildbyus', Authorization: `Bearer ${chave}` }, body: corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(30_000) });
    return { estado: r.status, validade: r.headers.get('github-authentication-token-expiration'), dados: await r.json().catch(() => null) };
};
if (!chave) falhas.push('O segredo GESTAO_TOKEN não existe ou está vazio.');
else {
    const modelo = await pedir('GET', 'repos/buildbyus/modelo');
    if (modelo.estado === 401) falhas.push('A chave não é válida. Pode ter sido mal copiada ou já ter expirado.');
    else {
        for (const repo of ['modelo', 'buildbyus.github.io', 'goncalo-floro']) {
            // Grava a descrição que já lá está: só resulta com Administration em Read and write.
            const { dados } = await pedir('GET', `repos/buildbyus/${repo}`);
            const admin = await pedir('PATCH', `repos/buildbyus/${repo}`, { description: dados?.description ?? '' });
            if (admin.estado !== 200) falhas.push(`Falta Administration (Read and write) no repo ${repo}: o GitHub respondeu ${admin.estado}.`);
        }
        // Um pedaço de texto solto, que não aparece em lado nenhum: só resulta com Contents em Read and write.
        const conteudo = await pedir('POST', 'repos/buildbyus/modelo/git/blobs', { content: 'teste', encoding: 'utf-8' });
        if (conteudo.estado !== 201) falhas.push(`Falta Contents (Read and write): o GitHub respondeu ${conteudo.estado}.`);
        if (modelo.dados && !modelo.dados.is_template) falhas.push('O repo modelo não está marcado como Template repository.');
        console.log(`::notice title=Validade::${modelo.validade || 'sem data de fim'}`);
    }
}
for (const f of falhas) console.log(`::error title=Chave::${f}`);
if (!falhas.length) console.log('::notice title=Chave::Está tudo certo.');
process.exitCode = falhas.length ? 1 : 0;
