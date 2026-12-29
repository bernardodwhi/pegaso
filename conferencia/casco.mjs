// O casco em apoio fica parado no chão? Mede, no apoio de cada membro, o desvio da sola em relação a um chão que
// passa para trás à velocidade do corpo (avanço por passada), e a altura do centro da sola.
import { criar, posar, MARCHA } from '../js/nucleo.js';
const E = criar({ nCorpo: 3000, nAsa: 100, nCrina: 20, nTopete: 5, nCauda: 20 });
const N = 2000, m = [['AE', 0, 'a0', MARCHA.apoioA], ['AD', 1, 'a1', MARCHA.apoioA], ['PE', 2, 'p0', MARCHA.apoioP], ['PD', 3, 'p1', MARCHA.apoioP]];
for (const [nome, i, k, d] of m) {
  let x0 = null, f0 = 0, dx = 0, dy = 0, n = 0;
  for (let q = 0; q < N; q++) {
    const u = (q + 0.5) / N * d * 0.84, f = MARCHA.fases[k] + u;   // até a saída do talão
    posar(E, { fase: f, passo: 1, empina: 0, asa: 0, ergue: 0, forca: 0, asaLuz: 0 });
    if (E.voo[i] !== 0) throw new Error(nome + ' no ar em pleno apoio');
    const x = E.sola[i * 2] + MARCHA.avanco * u;   // posição no chão
    if (x0 == null) x0 = x;
    dx = Math.max(dx, Math.abs(x - x0)); dy = Math.max(dy, Math.abs(E.sola[i * 2 + 1] - 0.4)); n++;
  }
  console.log(nome, 'desliza no chão até', dx.toFixed(2), 'cm; altura varia até', dy.toFixed(2), 'cm');
}
