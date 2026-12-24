// Corre no repo de cada pessoa sempre que ela muda alguma coisa, para lhe dizer o que está mal.
import { lerPessoa } from './ler.mjs';

const [pasta = '.', dono = 'alguem'] = process.argv.slice(2);
const { projetos, avisos } = await lerPessoa(pasta, dono);
const naActions = Boolean(process.env.GITHUB_ACTIONS);
const limpo = t => t.replace(/[\r\n%]/g, ' ');
for (const { onde, mensagem: { en, pt } } of avisos) console.log(naActions ? `::error title=${limpo(onde).replace(/[:,]/g, ' ')}::${limpo(`${en} / ${pt}`)}` : `✗ ${onde}: ${en} / ${pt}`);
console.log(projetos.length ? `Ready / Prontos: ${projetos.map(p => p.nome).join(', ')}` : 'No projects to publish yet. If you made one, check that it has "publish": true. / Ainda não há projetos para publicar. Se já fizeste um, confirma se tem "publish": true.');
process.exitCode = avisos.length ? 1 : 0;
