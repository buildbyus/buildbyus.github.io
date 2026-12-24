// Corre no repo de cada pessoa sempre que ela muda alguma coisa, para lhe dizer o que está mal.
import { lerPessoa } from './ler.mjs';

const [pasta = '.', dono = 'alguem'] = process.argv.slice(2);
const { projetos, avisos } = await lerPessoa(pasta, dono);
const naActions = Boolean(process.env.GITHUB_ACTIONS);
const limpo = t => t.replace(/[\r\n%]/g, ' ');
for (const { onde, mensagem } of avisos) console.log(naActions ? `::error title=${limpo(onde).replace(/[:,]/g, ' ')}::${limpo(mensagem)}` : `✗ ${onde}: ${mensagem}`);
console.log(projetos.length ? `Projetos prontos: ${projetos.map(p => p.nome).join(', ')}` : 'Ainda não há projetos para publicar. Se já fizeste um, confirma se tem "publicar": true.');
process.exitCode = avisos.length ? 1 : 0;
