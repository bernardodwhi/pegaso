// Conferência do ciclo: amostra a passada e conta, quadro a quadro, quantos cascos tocam o solo (pela própria animação).
import { criar, posar, MARCHA, apoios } from '../js/nucleo.js';
const E = criar({ nCorpo: 4000, nAsa: 200, nCrina: 50, nTopete: 10, nCauda: 50 });
const NOMES = ['AE', 'AD', 'PE', 'PD'];   // a ordem de E.voo: anterior lado 0 (esquerdo), anterior lado 1, posterior lado 0, posterior lado 1
const N = Number(process.argv[2] || 24), DESVIO = Number(process.argv[3] ?? 0.12);
const linhas = []; let min = 9, tem3 = 0; const soma = {};
const tipo = (no) => no.length === 3 ? (no.filter((n) => n[0] === 'P').length === 2 ? 'tríplice (2 post. + 1 ant.)' : 'tríplice (2 ant. + 1 post.)')
  : no.length === 2 ? (no[0][1] === no[1][1] ? 'lateral' : no[0][0] === no[1][0] ? 'bípede de mesma cintura' : 'diagonal') : no.length + ' cascos';
for (let k = 0; k < N; k++) {
  const f = (k + DESVIO) / N; posar(E, { fase: f, passo: 1, empina: 0, asa: 0, ergue: 0, forca: 0, asaLuz: 0 });
  const no = NOMES.filter((_, m) => E.voo[m] === 0), t = tipo(no);
  const alt = Math.max(...NOMES.map((_, m) => E.voo[m] === 0 ? Math.abs(E.sola[m * 2 + 1]) : 0));
  if (no.length !== apoios(f)) throw new Error('contagem diverge no quadro ' + (k + 1));
  min = Math.min(min, no.length); if (no.length === 3) tem3++; soma[t] = (soma[t] || 0) + 1;
  linhas.push(`| ${String(k + 1).padStart(2, '0')} | ${(f * 100).toFixed(1).padStart(5)} | ${no.length} | ${no.join(' ').padEnd(8)} | ${t} | ${alt.toFixed(2)} |`);
}
if (N <= 48) { console.log('| quadro | % da passada | cascos no solo | quais | apoio | sola acima do chão (cm) |'); console.log(linhas.join('\n')); }
console.log('quadros:', N, '| mínimo de cascos no solo:', min, '| quadros com três:', tem3, '|', JSON.stringify(Object.fromEntries(Object.entries(soma).map(([a, b]) => [a, (b / N * 100).toFixed(2) + '%']))));
console.log(min >= 2 && tem3 > 0 ? 'APROVADO' : 'REPROVADO');
