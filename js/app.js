/* Pégaso: a página. Um palco, um só cavalo, sempre na tela, que marcha quando a página rola.
   O cavalo é um desenho em traço fino: o contorno do corpo, a crina e a cauda em fios. Ouro, só no casco em apoio e
   no triângulo que liga três cascos no chão. Ele tem cerca de um terço da altura da tela e anda sobre uma linha de
   terra única. A rolagem conduz a passada: rolar faz marchar, parar detém o cavalo no quadro em que está, depois de
   um embalo curto. Com os controles da passada à vista, o ciclo para num tríplice apoio e pode ser lido quadro a
   quadro. Depois ele para de perfil, com as cotas do molde. Na chegada do Olimpo ele deixa a marcha e corre; a tela
   fica presa, ele salta, ganha asas e sobe, o chão fica para baixo e a página atravessa as nuvens até um céu de
   entardecer, onde o nome Olimpo aparece. Na saída anoitece e ele desce, pousa e acompanha a ficha; no fecho levanta
   voo, vira raio e depois constelação.
   Em tela larga o cavalo fica à direita do texto. Em tela alta ou estreita ele anda numa faixa ao pé da tela e o
   texto corre por cima dela. Com WebGL, o contorno sai da malha; sem ele, o mesmo desenho sai parado em Canvas 2D. */
import { criar, posar, rotacao, apoios, MARCHA, GALOPE, DISTANCIA } from './nucleo.js';
import { desenhar } from './desenho2d.js';

document.documentElement.classList.add('js');
const grau = Math.PI / 180;
const limite = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const suave = (t) => t * t * (3 - 2 * t);
const mistura = (a, b, t) => a + (b - a) * t;

const palco = document.getElementById('palco'), telaP = document.getElementById('pontos'), telaT = document.getElementById('tracos'), telaPauta = document.getElementById('pauta');
const ctx = telaT.getContext('2d'), ctxPauta = telaPauta.getContext('2d');
const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
const empilhada = () => innerWidth / innerHeight < 1.15;   // a mesma medida está em styles.css (23/20)

/* ---- as cenas ----
   guinada e arfagem em graus; alvo: para onde a câmera olha; D: distância da câmera ao alvo, em cm.
   apoio: 1 desenha a linha de terra e acende os cascos em apoio. medida: 1 na cena das cotas.
   alto: 1 na cena em que o conjunto pode subir acima da faixa do cavalo (as asas abertas), até logo abaixo do texto.
   corre: na chegada desta cena ele marcha, corre, salta e ganha asas. voo: a cena é mais alta que a janela e fica
   presa; nela o cavalo voa no alto da tela, sem chão, sobre o céu. pousa: na chegada ele desce, fecha as asas e
   volta a marchar. preso: a cena é mais alta que a janela, o texto fica preso e a mudança acontece enquanto ela
   passa. final: nessa passagem o cavalo alado vira raio e depois constelação.
   lente: a cena é mais alta que a janela e fica presa; enquanto ela passa, a vista chega perto dos cascos e a rolagem
   leva a passada devagar, por uma passada inteira. noTopo: a cena está no lugar quando o topo dela chega ao topo. */
const ANDA = { passo: 1, galope: 0, salto: 0, asa: 0, ergue: 0, forca: 0, asaLuz: 0, cascos: 1 };
const VOA = { passo: 0, galope: 0, salto: 1, asa: 1, ergue: 1, forca: 0.8, asaLuz: 1, cascos: 0 };
const ALADO = { ...ANDA, asaLuz: 1, ergue: 0.42, asa: 0.2 };   // em marcha, com as asas recolhidas sobre o dorso
const chao = { guinada: 84, arfagem: 12, alvo: [0, 80, 2], D: DISTANCIA, pose: ANDA, apoio: 1 };
const DEF = {
  heroi: chao,
  passada: { ...chao, lente: 1 },
  medida: { guinada: 90, arfagem: 0, alvo: [0, 96, 6], D: 2400, pose: { ...ANDA, passo: 0, cascos: 0 }, medida: 1 },
  olimpo: { ...chao, guinada: 80, pose: VOA, corre: 1, voo: 1 },
  ficha: { ...chao, pose: ALADO, pousa: 1, noTopo: 1 },
  fecho: { ...chao, guinada: 80, pose: VOA, alto: 1, preso: 1, final: 1 },
};
const secoes = [...document.querySelectorAll('[data-cena]')];
const CENAS = secoes.map((s) => ({ nome: s.dataset.cena, ...DEF[s.dataset.cena] }));
const iVoo = CENAS.findIndex((c) => c.voo), secVoo = secoes[iVoo], textoVoo = secVoo ? secVoo.querySelector('.cena__texto') : null;
const iLente = CENAS.findIndex((c) => c.lente), secLente = secoes[iLente], textoLente = secLente ? secLente.querySelector('.cena__texto') : null;
const iFicha = CENAS.findIndex((c) => c.pousa);
/* a vista de perto, na cena da passada: de cima e um pouco de frente, para o triângulo dos apoios abrir no chão */
const LENTE = { nome: 'lente', guinada: 64, arfagem: 31, alvo: [0, 62, 2], D: DISTANCIA, pose: ANDA, apoio: 1 };
const zonas = [...document.querySelectorAll('.zona')], topo = document.querySelector('.topo'), veu = document.getElementById('veu'), rodape = document.querySelector('.rodape');
const elQuadros = document.getElementById('quadros');
for (const c of CENAS) c.zona = zonas.indexOf(secoes[CENAS.indexOf(c)].closest('.zona'));

const E = criar();

/* o giro da vista, com a linha de terra sempre deitada na tela: o que a guinada inclinaria, um giro no plano da tela desfaz */
function giroDaVista(guinada, arfagem) {
  const R = rotacao(guinada, arfagem), a = -Math.atan2(R[7], R[6]), c = Math.cos(a), s = Math.sin(a);
  if (Math.abs(R[6]) < 0.2) return R;   // de frente ou de trás não há linha para deitar
  for (let q = 0; q < 9; q += 3) { const x = R[q], y = R[q + 1]; R[q] = x * c - y * s; R[q + 1] = x * s + y * c; }
  return R;
}
/* um ponto do espaço do cavalo na vista de uma cena, já com a perspectiva: [x, y] em cm no plano do alvo */
function naVista(c, R, x, y, z) {
  const px = x - c.alvo[0], py = y - c.alvo[1], pz = z - c.alvo[2], k = c.D / (c.D - (R[2] * px + R[5] * py + R[8] * pz));
  return [(R[0] * px + R[3] * py + R[6] * pz) * k, (R[1] * px + R[4] * py + R[7] * pz) * k];
}
/* mede o conjunto em cada cena: a caixa que o contém ao longo da passada e da batida de asa, e onde fica o chão
   dentro dela. larg: largura; acima e abaixo: quanto sobe e desce a partir do chão; dx: o meio, na horizontal. */
for (const c of [...CENAS, LENTE]) {
  const R = giroDaVista(c.guinada * grau, c.arfagem * grau), b = [1e9, -1e9, 1e9, -1e9];
  const junta = (q) => { if (q[0] < b[0]) b[0] = q[0]; if (q[0] > b[1]) b[1] = q[0]; if (q[1] < b[2]) b[2] = q[1]; if (q[1] > b[3]) b[3] = q[1]; };
  for (const fase of c.pose.passo ? [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] : [0]) for (const batida of c.pose.forca ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0]) {
    posar(E, { fase, batida, tempo: 1.26, ...c.pose });
    for (let v = 0; v < E.malha.nMalha; v += 2) junta(naVista(c, R, E.V[v * 3], E.V[v * 3 + 1], E.V[v * 3 + 2]));
    for (let i = 0; i < E.N; i++) if (E.luz[i] > 0) junta(naVista(c, R, E.pos[i * 3], E.pos[i * 3 + 1], E.pos[i * 3 + 2]));   // fios e, quando acesas, as asas
  }
  const g = naVista(c, R, 0, 0, c.alvo[2]);
  c.gy = g[1]; c.dx = (b[0] + b[1]) / 2; c.larg = (b[1] - b[0]) * 1.04; c.acima = (b[3] - g[1]) * 1.03; c.abaixo = Math.max(0, g[1] - b[2]); c.baixo = b[2] - g[1];   // baixo: onde começa o conjunto, acima do chão quando ele voa
  // na cena de medida entram as cotas, com margem para as linhas e os números
  if (c.medida) { c.larg += 52; c.acima += 14; c.abaixo += 30; }
}
/* na vista de perto, de onde a onde vão os cascos no chão ao longo da passada */
{
  const R = giroDaVista(LENTE.guinada * grau, LENTE.arfagem * grau); let a = 1e9, b = -1e9;
  for (let k = 0; k < 24; k++) { posar(E, { fase: k / 24, batida: 0, tempo: 1.26, ...ANDA }); for (const [m, lado] of [[0, 15], [3, -14.5], [1, -15], [2, 14.5]]) { const q = naVista(LENTE, R, lado, 0, E.sola[m * 2] - 96); if (q[0] < a) a = q[0]; if (q[0] > b) b = q[0]; } }
  LENTE.cascos = [a, b];
}
const ALTURA = CENAS[0].acima;   // o cavalo em marcha, do chão à ponta da orelha: a régua do tamanho na tela

/* os trechos de tríplice apoio dentro de uma passada, tirados da própria animação */
const TRIPLICES = [];
{ const n = 2000; let ini = -1; for (let k = 0; k <= n; k++) { const tres = k < n && apoios((k + 0.5) / n) === 3; if (tres && ini < 0) ini = k; if (!tres && ini >= 0) { TRIPLICES.push([ini / n, k / n]); ini = -1; } } }

/* ---- a passada em quadros ----
   A passada é dividida em 24 quadros de mesma duração. O desvio põe um quadro dentro de cada tríplice apoio, também
   nos dois mais curtos. Com os controles à vista, em pausa, o cavalo fica no quadro k; em movimento, a passada corre devagar. */
const N_QUADROS = 24, DESVIO = 0.12, QUADRO_TRIPLICE = 6;
const faseDoQuadro = (k) => (((k % N_QUADROS) + N_QUADROS) % N_QUADROS + DESVIO) / N_QUADROS;
const quadroDaFase = (f) => ((Math.round(f * N_QUADROS - DESVIO) % N_QUADROS) + N_QUADROS) % N_QUADROS;
const passada = { pausa: true, k: QUADRO_TRIPLICE };
/* na vista de perto a rolagem leva uma passada inteira, do quadro do tríplice até ele de novo. Dentro de cada
   tríplice apoio a mesma rolagem anda menos passada: o instante fica mais tempo na tela. u: 0 a 1 da rolagem. */
const passadaNaLente = (() => {
  const n = 960, peso = new Float32Array(n), ac = new Float32Array(n + 1), f0 = faseDoQuadro(QUADRO_TRIPLICE);
  const curto = (f) => { const t = TRIPLICES.find(([a, b]) => f >= a && f < b); return t && t[1] - t[0] < 0.03; };
  for (let k = 0; k < n; k++) { const f = (f0 + (k + 0.5) / n) % 1; peso[k] = apoios(f) === 3 ? (curto(f) ? 9 : 3.4) : 1; }
  for (let k = 0; k < n; k++) { let m = 0; for (let j = -5; j <= 5; j++) m += peso[(k + j + n) % n]; ac[k + 1] = ac[k] + m / 11; }
  return (u) => {
    const alvo = limite(u) * ac[n]; let a = 0, b = n;
    while (b - a > 1) { const m = (a + b) >> 1; if (ac[m] <= alvo) a = m; else b = m; }
    return f0 + (a + (alvo - ac[a]) / Math.max(1e-6, ac[a + 1] - ac[a])) / n;
  };
})();
let estatico = false;   // sem WebGL ou com movimento reduzido: a página só desenha quadros parados

/* ---- o palco e a rolagem ----
   O palco cobre a janela, por cima do texto, e é transparente fora do desenho. Na tela empilhada o cavalo anda na
   faixa do pé da tela (opaca, por baixo do palco); na tela larga, à direita do texto. */
let PW = 1, PH = 1, topoPx = 60, FAIXA = 0;   // o palco e a altura do topo, em px de CSS; a faixa do pé, na tela empilhada
let ancoras = CENAS.map((_, i) => i);         // a rolagem em que cada cena está no lugar
let inicios = ancoras;                        // a rolagem em que começa a mudança para cada cena, quando há seções corridas antes dela
let GEO = { emp: false, chaoY: 1, alvo: 1, meioX: 1, largura: 1, teto: 0, fundo: 1 };
let PINO = ancoras.map(() => 0);              // em que ponto da passagem para cada cena a tela fica presa (0 a 1)
let veuAlto = 0;                              // quanto a faixa do pé da tela subiu, na vista de perto
function medirCenas() {
  const y = scrollY, emp = empilhada();
  // a cena está no lugar quando a seção chega ao topo; se ela é mais alta que a janela, quando o fim dela chega ao pé
  FAIXA = emp && veu ? veu.offsetHeight - veuAlto : 0;
  // a cena do voo começa por cima do fim da cena anterior: a tela prende logo que o texto dela sai, sem tela vazia
  if (secVoo && iVoo > 0) {
    const s0 = secoes[iVoo - 1], t0 = s0.querySelector('.cena__texto'), pe = t0.getBoundingClientRect().bottom - s0.getBoundingClientRect().top;
    const m = estatico ? '' : -Math.round(Math.max(0, s0.offsetHeight - Math.max(0.2 * PH, pe - 0.1 * PH))) + 'px';
    if (secVoo.style.marginTop !== m) secVoo.style.marginTop = m;
  }
  // a ficha só fica presa onde cabe inteira acima do cavalo
  { const f = secoes[iFicha], cartao = f && f.querySelector('.miolo'); if (cartao) f.classList.toggle('ficha--presa', emp && !estatico && cartao.offsetHeight <= PH - FAIXA - topoPx - 34); }
  // na tela larga o texto preso da passada fica no meio da altura
  if (textoLente) textoLente.style.top = emp || estatico ? '' : Math.round(Math.max(topoPx + 16, (PH - textoLente.offsetHeight) / 2)) + 'px';
  ancoras = secoes.map((s, i) => { const r = s.getBoundingClientRect(); return Math.max(0, r.top + y, CENAS[i].noTopo ? 0 : r.bottom + y - innerHeight); });
  PINO = secoes.map((s, i) => (i ? limite((s.getBoundingClientRect().top + y - ancoras[i - 1]) / Math.max(1, ancoras[i] - ancoras[i - 1])) : 0));
  // a cena do salto é mais alta que a janela e o texto dela fica preso: o salto acontece enquanto ela passa
  inicios = secoes.map((s, i) => (CENAS[i].preso ? s.getBoundingClientRect().top + y : ancoras[i] - 0.95 * innerHeight));
  // o chão, o tamanho do cavalo (do chão à orelha) e o espaço em volta dele
  GEO = emp
    ? { emp, chaoY: PH - Math.max(40, Math.round(FAIXA * 0.16)), alvo: FAIXA * 0.78, meioX: PW / 2, largura: PW * 0.92, teto: PH - FAIXA + 8, fundo: PH - 6 }
    : { emp, chaoY: Math.round(PH * 0.7), alvo: PH * 0.33, meioX: PW * 0.745, largura: PW * 0.45, teto: topoPx + 12, fundo: PH - 12 };
  GEO.s = Math.min(GEO.alvo / ALTURA, GEO.largura / CENAS[0].larg);
  // a vista de perto: os quatro cascos tomam a largura; na tela empilhada, a faixa do pé sobe até logo abaixo do título
  if (textoLente) {
    const L = LENTE, vao = L.cascos[1] - L.cascos[0], h2 = textoLente.querySelector('h2');
    if (emp) {
      const cima = parseFloat(getComputedStyle(textoLente).top) || 0;
      L.teto = Math.min(PH - FAIXA, Math.max(PH * 0.16, cima + h2.offsetTop + h2.offsetHeight + PH * 0.024));
      L.sobe = PH - FAIXA - L.teto; L.painel = limite(PW * 0.2, 104, 196);
      L.chaoY = PH - Math.max(58, Math.round(PH * 0.078)); L.meioX = PW / 2;
      L.s = Math.min(PW * 0.78 / vao, (L.chaoY - L.teto - L.painel) / L.acima, GEO.s * 2.6);
    } else {
      L.teto = topoPx + 12; L.sobe = 0; L.painel = 0; L.chaoY = Math.round(PH * 0.8); L.meioX = PW * 0.76;
      L.s = Math.min(PW * 0.38 / vao, (L.chaoY - L.teto) / L.acima, GEO.s * 2.4);
    }
    L.s = Math.max(L.s, GEO.s); L.dxc = (L.cascos[0] + L.cascos[1]) / 2;
  }
  CENAS.forEach((c, i) => {
    let teto = GEO.teto;
    // com as asas abertas o conjunto sobe acima da faixa: até logo abaixo do texto da cena, medido com ela no lugar
    if (c.alto && emp) {
      const texto = secoes[i].querySelector('.cena__texto'), est = getComputedStyle(texto);
      const cima = est.position === 'sticky' ? parseFloat(est.top) || 0 : texto.getBoundingClientRect().top - secoes[i].getBoundingClientRect().top;
      teto = Math.max(topoPx + 8, Math.min(cima + texto.offsetHeight + 14, GEO.chaoY - 0.36 * (GEO.chaoY - topoPx)));   // nunca menos de 36% da altura livre para o conjunto
    }
    c.teto = teto; c.chaoY = GEO.chaoY;
    c.s = Math.min(GEO.s, GEO.largura / c.larg, (GEO.chaoY - teto) / c.acima, c.abaixo > 1 ? (GEO.fundo - GEO.chaoY) / c.abaixo : 1e9);
    // na cena do voo não há chão: o conjunto fica no meio de uma caixa no alto da tela (acima do texto, na tela
    // empilhada; ao lado dele, na larga). O chão dessa vista fica onde cairia, abaixo da caixa, e não é desenhado.
    if (c.voo) {
      // na tela empilhada o texto fica na metade de baixo; em tela baixa ele sobe o que for preciso para o horizonte caber abaixo dele
      const alt = textoVoo.offsetHeight;
      if (emp) textoVoo.style.top = Math.round(Math.max(topoPx + PH * 0.2, Math.min(PH * 0.47, PH * 0.85 - alt))) + 'px'; else textoVoo.style.top = '';
      const cima = parseFloat(getComputedStyle(textoVoo).top) || 0;
      const y0 = topoPx + (emp ? 4 : 14), y1 = emp ? cima - PH * 0.03 : PH * 0.7, larg = emp ? PW * 0.9 : GEO.largura;
      c.s = Math.min(GEO.s, larg / c.larg, (y1 - y0) / (c.acima - c.baixo));
      c.chaoY = (y0 + y1) / 2 + (c.acima + c.baixo) / 2 * c.s; c.teto = y0;
      // o horizonte do céu fica abaixo do texto; o sol, atrás do cavalo; por trás do texto o céu fica liso
      const pe = cima + alt, r = textoVoo.getBoundingClientRect();
      CEU.horiz = +(1 - limite((emp ? pe + PH * 0.075 : Math.max(pe + PH * 0.06, PH * 0.77)) / PH, 0.6, 0.93)).toFixed(4);
      CEU.sol = +(GEO.meioX / PW).toFixed(4);
      CEU.texto = [emp ? -1 : (r.left - 8) / PW, 1 - (pe + 6) / PH, emp ? 2 : (r.right + 8) / PW, 1 - (cima - 6) / PH].map((v) => +v.toFixed(4));
    }
  });
}
function progresso() {
  const y = scrollY, n = ancoras.length;
  let u = 0;
  for (let i = 0; i < n - 1; i++) {
    // entre cenas de zonas diferentes há seções corridas: a mudança acontece só na chegada, numa janela de rolagem
    if (CENAS[i].zona !== CENAS[i + 1].zona) u += limite((y - inicios[i + 1]) / Math.max(1, ancoras[i + 1] - inicios[i + 1]));
    else u += limite((y - ancoras[i]) / Math.max(1, ancoras[i + 1] - ancoras[i]));
  }
  return u;
}
function cenaAtual(u) {
  const i = Math.min(CENAS.length - 2, Math.floor(u));
  return { i, k: limite((u - i - 0.12) / 0.76), r: limite(u - i) };
}
/* quanto os controles da passada estão à vista, de 0 a 1: é com eles no meio da área de leitura que o ciclo
   desacelera e para num tríplice apoio */
function foco() {
  if (!elQuadros) return 0;
  const r = elQuadros.getBoundingClientRect(), alto = topoPx, baixo = innerHeight - FAIXA, meio = (alto + baixo) / 2, vao = baixo - alto;
  const centrado = limite(1.6 - Math.abs((r.top + r.bottom) / 2 - meio) / (0.24 * vao));
  /* com o cavalo na faixa ao pé da tela, a cena pode encher a área de leitura e deixar os controles na parte de baixo
     dela: aí basta estarem inteiros à vista */
  const fora = Math.max(0, alto - r.top) + Math.max(0, r.bottom - baixo);
  const inteiro = FAIXA > 0 && r.height < vao ? limite(1 - fora / (0.1 * vao)) : 0;
  return suave(Math.max(centrado, inteiro));
}
/* o rodapé, quando chega, empurra o palco e a faixa para cima: o desenho sai da tela com o fim da página, e o texto
   preso do fecho sobe junto, para a constelação não passar por cima dele */
const textoPreso = document.querySelector('.cena--fecho .cena__texto');
let empurrado = 0;
function empurrar() {
  const d = Math.min(0, Math.round(rodape.getBoundingClientRect().top - innerHeight));
  if (d === empurrado) return;
  empurrado = d; const t = d ? `translate3d(0,${d}px,0)` : '';
  palco.style.transform = t; if (veu) veu.style.transform = t; if (textoPreso) textoPreso.style.transform = t;
}

/* ---- giro com o ponteiro: de leve, só onde há ponteiro ---- */
const giro = { alvoX: 0, alvoY: 0, x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  giro.alvoX = (e.clientX / innerWidth - 0.5) * 2; giro.alvoY = (e.clientY / innerHeight - 0.5) * 2;
}, { passive: true });

/* a vista de perto num instante da passagem para a cena da passada: z, quanto a vista está perto (0 a 1);
   u, quanto da passada lenta já passou (0 a 1). Parado (sem WebGL ou com movimento reduzido) não há vista de perto. */
function lenteEm(c) {
  if (estatico || c.i !== iLente - 1 || !(PINO[iLente] > 0 && PINO[iLente] < 0.98)) return null;
  const rp = PINO[iLente], q = limite((c.r - rp) / (1 - rp)), s = (a, b) => suave(limite((q - a) / (b - a)));
  // o fim da cena presa fica sem a vista de perto: ali o texto e os controles estão no lugar e respondem
  return { q, z: s(0.0, 0.16) * (1 - s(0.74, 0.88)), u: limite((q - 0.15) / 0.6) };
}
/* a faixa do pé da tela sobe com a vista de perto e cobre o texto que fica atrás dela */
function faixaDaLente(z) {
  const px = GEO.emp ? Math.round(LENTE.sobe * z) : 0;
  if (px === veuAlto || !veu) return;
  veuAlto = px; veu.style.height = px ? FAIXA + px + 'px' : '';
  if (secLente) secLente.classList.toggle('sob-lente', px > 8);
}
/* ---- câmara: tudo o que o desenho precisa saber de um instante ---- */
function vista(j) {
  const C = CENAS[j], s = C.s;
  // o chão fica sempre na mesma linha da tela; o meio do conjunto, no meio do espaço dele
  return { C, F: s * C.D, cx: GEO.meioX - C.dx * s, cy: C.chaoY + C.gy * s };
}
function camara(c, t) {
  let A = vista(c.i), B = vista(c.i + 1);
  const r = c.r, sr = (a, b) => suave(limite((r - a) / (b - a)));
  const paraVoo = B.C.voo, doVoo = A.C.voo && B.C.pousa, L = lenteEm(c);
  // no fecho a vista muda logo no começo da passagem, junto com as asas que abrem; o resto dela é do raio e da constelação
  let k = B.C.final ? sr(0, 0.15) : suave(c.k), gdy = 0, chao = 1, corrida = 1;
  // na cena da passada, com a tela presa, a vista chega perto dos cascos e volta
  if (L) { A = B; B = { C: LENTE, F: LENTE.s * LENTE.D, cx: LENTE.meioX - LENTE.dxc * LENTE.s, cy: LENTE.chaoY + LENTE.gy * LENTE.s }; k = L.z; }
  if (paraVoo) {
    // a chegada do Olimpo tem dois tempos: enquanto o texto da medida sobe, a vista volta à da marcha e ele corre; com a
    // tela presa, ele salta e a vista sobe para a do voo. O chão não sobe com ela: fica onde está, cai para fora da tela e some.
    const M = vista(0), rp = Math.max(0.02, PINO[c.i + 1]), a = limite(r / rp), q = limite((r - rp) / (1 - rp));
    const sa = (x, y) => suave(limite((a - x) / (y - x))), sq = (x, y) => suave(limite((q - x) / (y - x)));
    corrida = limite((a - 0.04) / 0.3);
    if (q <= 0.07) { B = M; k = sa(0.06, 0.62); }
    else { A = M; k = sq(0.07, 0.42); gdy = (A.cy - mistura(A.cy, B.cy, k)) + PH * 0.6 * Math.pow(sq(0.08, 0.3), 2); chao = 1 - sq(0.14, 0.3); }
  }
  // na saída do voo ele desce até a faixa do chão; a linha de terra surge no lugar dela, vinda de baixo
  if (doVoo) { k = sr(0.02, 0.32); gdy = (B.cy - mistura(A.cy, B.cy, k)) + PH * 0.2 * (1 - sr(0.06, 0.3)); chao = sr(0.1, 0.3); }
  const geo = (a, b) => a * Math.pow(b / a, k);
  const medida = mistura(A.C.medida || 0, B.C.medida || 0, k), meta = B.C.final ? r : 0;
  // a linha de terra volta logo que ele sai da medida para correr, e some quando o raio cai
  const apoio = (paraVoo ? Math.max(mistura(A.C.apoio || 0, 1, k), 0.55 + 0.45 * corrida) * chao : doVoo ? chao : mistura(A.C.apoio || 0, B.C.apoio || 0, k)) * (1 - suave(limite((meta - 0.62) / 0.1)));
  const D = geo(A.C.D, B.C.D), s = geo(A.F, B.F) / D;
  const solto = 1 - 0.8 * medida;   // na cena de medida a vista quase não gira com o ponteiro
  const R = giroDaVista((mistura(A.C.guinada, B.C.guinada, k) + giro.x * 5 * solto) * grau, (mistura(A.C.arfagem, B.C.arfagem, k) + giro.y * 2 * solto) * grau);
  return {
    R, alvo: A.C.alvo.map((v, q) => mistura(v, B.C.alvo[q], k)), D, s, cx: mistura(A.cx, B.cx, k), cy: mistura(A.cy, B.cy, k),
    perto: Math.max(6, D - 460), longe: D + 760, emp: GEO.emp, gdy,
    lente: L ? L.z : 0,
    // a moldura da fotografia, em volta do cavalo, com a ficha no lugar
    foto: iFicha < 0 ? 0 : c.i === iFicha - 1 ? sr(0.46, 0.62) : c.i === iFicha ? 1 - sr(0, 0.05) : 0,
    // cotas e apoios só aparecem com a cena quase no lugar
    cotas: suave(limite((medida - 0.86) / 0.14)), apoio: suave(limite((apoio - 0.55) / 0.45)), foco: Math.max(foco(), L ? L.z : 0), meta, teto: CENAS[c.i + 1].teto ?? GEO.teto,
  };
}
/* o céu e o texto da cena presa do Olimpo, num instante da rolagem.
   sobe: a travessia das nuvens, de 0 (a noite da página) a 1 (o céu no lugar). noite: o anoitecer, na saída da cena.
   veu: quanto a faixa do pé da tela está lá (ela sai enquanto a cena está presa, porque o texto ocupa a tela toda). */
let nomeNoCeu = null;
function estadoDoCeu(c) {
  if (iVoo < 0) return { sobe: 0, noite: 0, veu: 1, nome: 0 };
  const vh = innerHeight, passou = scrollY - ancoras[iVoo], antes = c.i === iVoo - 1, rp = PINO[iVoo];
  const q = antes ? limite((c.r - rp) / (1 - rp)) : c.i >= iVoo ? 1 : 0, sq = (a, b) => suave(limite((q - a) / (b - a)));
  // o teto de nuvens começa a descer logo que a tela prende, com o salto
  const sobe = limite((q - 0.04) / 0.56);
  const noite = suave(limite((passou - 0.05 * vh) / (0.5 * vh)));
  // o nome e o texto entram sozinhos, de uma vez, com o céu no lugar; na tela empilhada, saem logo que a cena se solta
  const nome = q >= 0.57 && (!GEO.emp || passou < 0.02 * vh);
  if (nome !== nomeNoCeu && secVoo) { nomeNoCeu = nome; secVoo.classList.toggle('no-ceu', nome); }
  const veu = !GEO.emp ? 1 : antes ? 1 - sq(0, 0.05) : c.i >= iVoo ? suave(limite((passou - 0.04 * vh) / (0.05 * vh))) : 1;
  return { sobe, noite, veu, nome: nome ? 1 : 0 };
}
/* A rolagem conduz a passada: o que foi rolado vira passada a pagar, e nada do que foi rolado se perde até TETO
   passadas de saldo (um salto de âncora não vira uma corrida). Em rolagem comum a passada sai na hora; em rolagem
   muito rápida a cadência sobe até RITMO passadas por segundo e o resto do saldo é o embalo: rolagem parada, ele
   ainda anda o que falta e para no quadro em que estiver. Com os controles à vista a rolagem perde força e o ciclo assenta no quadro
   escolhido, que de início é um tríplice apoio; com «ver em movimento», ali ele corre sozinho, devagar.
   andado: o chão percorrido, em cm. */
const RITMO = 5, TETO = 4;
let fasePassada = faseDoQuadro(QUADRO_TRIPLICE), tAntes = null, yAntes = scrollY, saldo = 0, andado = 0;
const pxPorPassada = () => limite(innerHeight * 0.2, 240, 320);
function pose(c, t) {
  const A = CENAS[c.i], B = CENAS[c.i + 1], k = suave(c.k), sv = (a, b) => suave(limite((c.k - a) / (b - a)));
  const r = c.r, sr = (a, b) => suave(limite((r - a) / (b - a)));   // r: a passagem inteira, de uma cena no lugar à outra
  const p = {};
  for (const n in A.pose) p[n] = mistura(A.pose[n], B.pose[n], k);
  // antes de ser medido ele marcha inteiro até a cena chegar, e só então para
  if (B.medida) p.passo = A.pose.passo * (1 - sv(0.5, 0.92));
  // ato 1, a chegada do Olimpo: ele sai da medida em marcha e passa à corrida enquanto o texto da medida sobe. Com a
  // tela presa, salta sem parar e ganha asas no ar; o resto da passagem é do voo e do céu.
  if (B.corre) {
    const rp = Math.max(0.02, PINO[c.i + 1]), a = limite(r / rp), q = limite((r - rp) / (1 - rp));
    const sa = (x, y) => suave(limite((a - x) / (y - x))), sq = (x, y) => suave(limite((q - x) / (y - x)));
    p.passo = sa(0.04, 0.2) * (1 - sq(0.1, 0.2)); p.galope = sa(0.2, 0.62); p.cascos = sa(0.08, 0.24) * (1 - sq(0, 0.045));
    p.salto = limite(q / 0.2); p.empina = sq(0.06, 0.16) * (1 - sq(0.28, 0.44));
    p.asaLuz = sq(0.08, 0.13); p.ergue = sq(0.1, 0.24); p.asa = sq(0.12, 0.3); p.forca = B.pose.forca * sq(0.26, 0.34);
    p.impulso = q > 0.05 && q < 0.24 ? (q - 0.05) / 0.19 : 0;   // as ondas no chão, de onde os posteriores empurram
  }
  // ato 2, a chegada da ficha: ele desce, fecha as asas no flanco e volta a marchar, antes de a ficha subir até ele
  if (B.pousa) {
    p.forca = A.pose.forca * (1 - sr(0, 0.08)); p.asa = mistura(1, B.pose.asa, sr(0.05, 0.26)); p.ergue = mistura(1, B.pose.ergue, sr(0.1, 0.3)); p.asaLuz = 1;
    p.salto = 1 - limite((r - 0.08) / 0.22); p.passo = sr(0.28, 0.38); p.cascos = sr(0.32, 0.42); p.galope = 0;
  }
  // o fecho: ele para, abre as asas e sai do chão; o resto da passagem é do raio e da constelação
  if (B.final) {
    p.passo = 1 - sr(0, 0.05); p.cascos = 1 - sr(0.015, 0.05); p.salto = limite((r - 0.03) / 0.14); p.galope = 0; p.empina = sr(0.06, 0.12) * (1 - sr(0.14, 0.2));
    p.asaLuz = 1; p.ergue = mistura(A.pose.ergue, 1, sr(0.04, 0.13)); p.asa = mistura(A.pose.asa, 1, sr(0.06, 0.17)); p.forca = B.pose.forca * sr(0.15, 0.2);
    p.impulso = r > 0.045 && r < 0.17 ? (r - 0.045) / 0.125 : 0;
  }
  const f = foco();
  if (estatico) { fasePassada = faseDoQuadro(f > 0.5 ? passada.k : QUADRO_TRIPLICE); return { ...p, fase: fasePassada, batida: 0.9, tempo: 1.26 }; }
  const dt = tAntes == null ? 0 : limite(t - tAntes, 0, 0.1); tAntes = t;
  const y = scrollY, rolado = Math.abs(y - yAntes); yAntes = y;
  saldo = Math.min(TETO, saldo + rolado / pxPorPassada());
  const paga = Math.min(saldo, Math.min(RITMO, saldo * 8 + 0.25) * dt); saldo -= paga;
  let d = paga * (1 - f);
  const L = lenteEm(c);
  if (L && L.z > 0.001) {
    // de perto, a rolagem leva a passada devagar, por uma passada inteira, do tríplice até ele de novo
    let e = passadaNaLente(L.u) - fasePassada; e -= Math.round(e);
    d = e * Math.min(1, dt * (6 + 30 * L.z * L.z)); saldo = 0;
  } else if (f > 0) {
    if (passada.pausa) { let e = faseDoQuadro(passada.k) - fasePassada; e -= Math.round(e); d += e * Math.min(1, dt * 6) * f; }
    else d += dt / 6 * f;
  }
  d *= 1 + 0.3 * (p.galope || 0);   // na corrida a cadência sobe um pouco, e o chão passa bem mais depressa
  fasePassada = (((fasePassada + d) % 1) + 1) % 1; andado += d * mistura(MARCHA.avanco, GALOPE.avanco, p.galope || 0) * Math.max(p.passo ?? 1, limite(((p.salto || 0) - 0.5) * 2));
  return { ...p, fase: fasePassada, batida: t * 2.1, tempo: t };
}

/* ---- os traços: a linha de terra, os apoios no chão e as cotas da morfologia ---- */
const TINTA = 'rgba(242,237,228,', OURO = 'rgba(230,200,122,';
let brilho = 0, tBrilho = null;
function tracos(cam, t, p) {
  const d = telaT.width / PW;
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, PW, PH);
  if (cam.apoio >= 0.01) { ctx.save(); ctx.translate(0, cam.gdy || 0); desenharApoios(cam, t, p); if (p && p.impulso > 0) desenharImpulso(cam, p.impulso); ctx.restore(); }
  if (cam.cotas >= 0.01) desenharCotas(cam);
  if (cam.lente > 0.5 && cam.emp) desenharPainel(cam, quadro.fase || 0);
  if (cam.foto > 0.01) desenharMoldura(cam);
  metamorfose(cam, t);
}
const linha = (p, q, cor, larg = 1) => { ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); };
/* ponto do espaço do cavalo (x para o lado, y para cima, z para a frente) -> tela */
function ponto(cam, x, y, z) {
  const { R, alvo, D, s } = cam, px = x - alvo[0], py = y - alvo[1], pz = z - alvo[2];
  const k = D / (D - (R[2] * px + R[5] * py + R[8] * pz));
  return [cam.cx + (R[0] * px + R[3] * py + R[6] * pz) * k * s, cam.cy - (R[1] * px + R[4] * py + R[7] * pz) * k * s];
}
/* os quatro cascos: [índice em E.sola e E.voo, lado (cm), nome na pauta, início do apoio na passada, duração do apoio] na ordem em que tocam o chão */
const CASCOS = [[0, 15, 'ANT. ESQ.', MARCHA.fases.a0, MARCHA.apoioA], [3, -14.5, 'POST. DIR.', MARCHA.fases.p1, MARCHA.apoioP], [1, -15, 'ANT. DIR.', MARCHA.fases.a1, MARCHA.apoioA], [2, 14.5, 'POST. ESQ.', MARCHA.fases.p0, MARCHA.apoioP]];
/* o estado de apoio num instante da passada: tríplice, lateral (dois do mesmo lado) ou diagonal */
function estadoDe(f) {
  const no = CASCOS.filter(([, , , ini, dur]) => (((f - ini) % 1) + 1) % 1 < dur);
  return no.length === 3 ? 'triplice' : no.length === 2 ? (no[0][1] * no[1][1] > 0 ? 'lateral' : 'diagonal') : '';
}
/* o impulso do salto: duas ondas de ouro que se abrem no chão, de onde os posteriores empurraram */
const pisada = [0, 0];   // onde cada posterior tocou o chão por último (cm, ao longo do corpo)
function desenharImpulso(cam, u) {
  const achata = Math.max(0.12, Math.abs(cam.R[5]));
  for (let m = 0; m < 2; m++) for (let onda = 0; onda < 2; onda++) {
    const v = limite(u * 1.25 - onda * 0.25); if (v <= 0 || v >= 1) continue;
    const q = ponto(cam, m ? -14.5 : 14.5, 0, pisada[m]), raio = (8 + 62 * (1 - Math.pow(1 - v, 2.2))) * cam.s;
    ctx.beginPath(); ctx.ellipse(q[0], q[1], raio, raio * achata, 0, 0, 6.2832);
    ctx.strokeStyle = OURO + 0.8 * cam.apoio * Math.pow(1 - v, 1.6) + ')'; ctx.lineWidth = 1.4; ctx.stroke();
  }
}
/* a leitura da vista de perto, na tela empilhada: o estado do apoio, o quadro e a pauta, no alto da faixa do cavalo */
function desenharPainel(cam, fase) {
  const a = suave(limite((cam.lente - 0.5) / 0.5)), L = LENTE, m = limite(PW * 0.05, 20, 72), y0 = PH - FAIXA - veuAlto + L.painel * 0.14;
  const letra = limite(PW * 0.0185, 11, 18), estado = estadoDe(fase), leg = LEGENDAS[estado] || LEGENDAS.lateral, folga = letra * 0.16;
  ctx.save(); ctx.globalAlpha = a; ctx.textBaseline = 'middle';
  ctx.font = `500 ${letra}px Inter, system-ui, sans-serif`; ctx.fillStyle = estado === 'triplice' ? OURO + '1)' : TINTA + '0.95)';
  let x = m; for (const ch of leg[0]) { ctx.fillText(ch, x, y0); x += ctx.measureText(ch).width + folga; }
  const cont = `QUADRO ${String(quadroDaFase(fase) + 1).padStart(2, '0')} DE ${N_QUADROS}`;
  let larg = 0; for (const ch of cont) larg += ctx.measureText(ch).width + folga;
  // a descrição do apoio só entra se couber ao lado do contador
  ctx.font = `400 ${letra * 1.16}px Inter, system-ui, sans-serif`; ctx.fillStyle = TINTA + '0.66)';
  if (x + letra * 0.5 + ctx.measureText('\u00b7 ' + leg[1]).width < PW - m - larg - letra * 1.6) ctx.fillText('\u00b7 ' + leg[1], x + letra * 0.5, y0);
  ctx.font = `500 ${letra}px Inter, system-ui, sans-serif`; ctx.fillStyle = TINTA + '0.66)';
  x = PW - m - larg; for (const ch of cont) { ctx.fillText(ch, x, y0); x += ctx.measureText(ch).width + folga; }
  ctx.translate(m, y0 + letra * 1.3); riscarPauta(ctx, PW - 2 * m, L.painel * 0.56, fase);
  ctx.restore();
}
/* a moldura da fotografia: com a ficha no lugar, quatro cantos em volta do cavalo e o aviso de que ali entram as
   fotos do animal. A página não inventa uma fotografia. */
function desenharMoldura(cam) {
  const a = cam.foto, C = CENAS[iFicha], m = limite(PW * 0.05, 20, 72);
  const x0 = cam.emp ? m : GEO.meioX - GEO.largura / 2, x1 = cam.emp ? PW - m : Math.min(PW - 16, GEO.meioX + GEO.largura / 2);
  const y0 = cam.emp ? PH - FAIXA + 16 : C.chaoY - C.acima * C.s - 44, y1 = cam.emp ? PH - 12 : C.chaoY + 46, c = limite(PW * 0.028, 14, 30);
  ctx.save(); ctx.strokeStyle = TINTA + 0.5 * a + ')'; ctx.lineWidth = 1; ctx.beginPath();
  for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { ctx.moveTo(x + sx * c, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * c); }
  ctx.stroke();
  const letra = limite(PW * 0.0165, 10.5, 16), folga = letra * 0.18; ctx.font = `500 ${letra}px Inter, system-ui, sans-serif`; ctx.textBaseline = 'middle';
  let x = x0 + c * 0.7; const y = y0 + c * 0.7 + letra * 0.2;
  ctx.fillStyle = OURO + a + ')'; for (const ch of '( FOTOS )') { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + folga; }
  x += letra * 0.8; ctx.fillStyle = TINTA + 0.7 * a + ')';
  // o aviso encurta onde a tela é estreita
  const mede = (txt) => { let l = 0; for (const ch of txt) l += ctx.measureText(ch).width + folga; return l; };
  const aviso = ['AQUI ENTRAM AS FOTOS DO SEU ANIMAL', 'AS FOTOS DO SEU ANIMAL', 'DO SEU ANIMAL'].find((txt) => x + mede(txt) < x1 - c * 1.2) || '';
  for (const ch of aviso) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + folga; }
  ctx.restore();
}
function desenharApoios(cam, t, p) {
  const a = cam.apoio, luzes = a * limite(p ? p.cascos : 1);
  // 1. a linha de terra: uma só, por baixo do cavalo, com marcas a cada 50 cm que passam para trás quando ele anda
  {
    const xe = cam.emp ? 0 : PW * 0.5, g = ctx.createLinearGradient(xe, 0, PW, 0), borda = cam.emp ? 0.06 : 0.14;
    g.addColorStop(0, TINTA + '0)'); g.addColorStop(borda, TINTA + 0.42 * a + ')'); g.addColorStop(1 - borda * 0.6, TINTA + 0.42 * a + ')'); g.addColorStop(1, TINTA + '0)');
    ctx.save(); ctx.beginPath(); ctx.rect(xe, 0, PW - xe, PH); ctx.clip();
    ctx.strokeStyle = g; ctx.lineWidth = 1; ctx.beginPath();
    const p0 = ponto(cam, 0, 0, -1100), p1 = ponto(cam, 0, 0, 900); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
    const resto = ((andado % 50) + 50) % 50;
    for (let z = -1100 - resto; z <= 900; z += 50) { const q0 = ponto(cam, -7, 0, z), q1 = ponto(cam, 7, 0, z); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); }
    ctx.stroke(); ctx.restore();
  }
  if (luzes < 0.01) return;
  // 2. os cascos em apoio acendem no chão; entre dois, uma linha; entre três, um triângulo de luz
  for (let m = 0; m < 2; m++) if (E.voo[2 + m] === 0) pisada[m] = E.sola[(2 + m) * 2] - 96;
  const noChao = CASCOS.filter(([m]) => E.voo[m] === 0).map(([m, lado]) => ponto(cam, lado, 0, E.sola[m * 2] - 96));
  const tres = noChao.length === 3;
  if (estatico || tBrilho == null) brilho = tres ? 1 : 0;
  else { const dt = limite(t - tBrilho, 0, 0.1); brilho += ((tres ? 1 : 0) - brilho) * Math.min(1, dt * (tres ? 26 : 9)); }
  tBrilho = t;
  const achata = Math.max(0.12, Math.abs(cam.R[5])), raio = Math.max(5, 5.2 * cam.s);   // o anel é um círculo no chão, visto de cima em ângulo
  if (noChao.length >= 2) {
    ctx.beginPath(); noChao.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
    if (tres) { ctx.fillStyle = OURO + 0.3 * luzes * brilho + ')'; ctx.fill(); }
    ctx.strokeStyle = (tres ? OURO + 0.95 * luzes * Math.max(0.35, brilho) : TINTA + 0.32 * luzes) + ')'; ctx.lineWidth = tres ? 1.5 : 1; ctx.stroke();
  }
  for (const q of noChao) {
    const luz = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], raio * 2.6);
    luz.addColorStop(0, OURO + 0.34 * luzes + ')'); luz.addColorStop(0.4, OURO + 0.1 * luzes + ')'); luz.addColorStop(1, OURO + '0)');
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(1, Math.max(0.3, achata * 1.6)); ctx.translate(-q[0], -q[1]);
    ctx.fillStyle = luz; ctx.beginPath(); ctx.arc(q[0], q[1], raio * 2.6, 0, 6.2832); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(q[0], q[1], raio, raio * achata, 0, 0, 6.2832);
    ctx.strokeStyle = OURO + 0.95 * luzes + ')'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // 3. o rótulo: com o ciclo parado num tríplice apoio, o nome dele sob o triângulo
  // (na vista de perto da tela empilhada o nome já está no painel, no alto da faixa)
  const ar = luzes * cam.foco * brilho * (cam.emp ? 1 - suave(limite((cam.lente - 0.3) / 0.4)) : 1);
  if (tres && ar > 0.02) {
    const letra = limite(PW * (cam.emp ? 0.0175 : 0.013), 10.5, cam.emp ? 17 : 13.5), xm = (noChao[0][0] + noChao[1][0] + noChao[2][0]) / 3, yb = Math.max(noChao[0][1], noChao[1][1], noChao[2][1]) + raio * achata + letra * 1.5;
    ctx.font = `500 ${letra}px Inter, system-ui, sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = OURO + ar + ')';
    const txt = 'TRÍPLICE APOIO', folga = letra * 0.2; let larg = 0; for (const ch of txt) larg += ctx.measureText(ch).width + folga;
    espacado(txt, limite(xm - larg / 2, 8, PW - larg - 8), Math.min(yb, PH - letra), folga);
  }
}
/* a pauta: uma passada em 24 quadros, uma linha por casco; cheio = casco no chão; faixas de ouro = três cascos.
   Fica junto dos controles, no texto, e não no palco. */
let pautaLida = '';
function desenharPauta(faseAgora) {
  const w = telaPauta.clientWidth, h = telaPauta.clientHeight;
  if (!w || !h) return;
  const r = telaPauta.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  const d = Math.min(devicePixelRatio || 1, 2), chave = [w, h, d, faseAgora.toFixed(4)].join();
  if (chave === pautaLida) return;
  pautaLida = chave;
  if (telaPauta.width !== Math.round(w * d) || telaPauta.height !== Math.round(h * d)) { telaPauta.width = Math.round(w * d); telaPauta.height = Math.round(h * d); }
  ctxPauta.setTransform(d, 0, 0, d, 0, 0); ctxPauta.clearRect(0, 0, w, h);
  riscarPauta(ctxPauta, w, h, faseAgora);
}
function riscarPauta(c, w, h, faseAgora) {
  const letra = limite(w * 0.021, 9.5, 16.5), sig = letra * 7.6, px0 = sig, larg = w - px0 - 2, y0 = 1, py0 = y0 + 12, y1 = h - 2, passo = (y1 - py0) / 4;
  const agora = quadroDaFase(faseAgora);
  for (const [f0, f1] of TRIPLICES) { c.fillStyle = OURO + '0.18)'; c.fillRect(px0 + f0 * larg, py0 - 2, (f1 - f0) * larg, y1 - py0 + 2); c.fillStyle = OURO + '0.9)'; c.fillRect(px0 + f0 * larg, py0 - 2, (f1 - f0) * larg, 1.5); }
  // a régua dos quadros, com o quadro da vez em destaque
  for (let q = 0; q < N_QUADROS; q++) { const x = px0 + faseDoQuadro(q) * larg, vez = q === agora; c.fillStyle = vez ? OURO + '1)' : TINTA + '0.34)'; c.fillRect(x - (vez ? 1 : 0.5), y0 - (vez ? 1 : 0), vez ? 2 : 1, vez ? 8 : 5); }
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `500 ${letra}px Inter, system-ui, sans-serif`;
  CASCOS.forEach(([m, , nome, ini, dur], q) => {
    const y = py0 + passo * (q + 0.5), fim = ini + dur, noChao = (((faseAgora - ini) % 1) + 1) % 1 < dur;
    c.fillStyle = TINTA + '0.66)'; { let x = 0; for (const ch of nome) { c.fillText(ch, x, y); x += c.measureText(ch).width + letra * 0.1; } }
    c.fillStyle = TINTA + '0.13)'; c.fillRect(px0, y - 0.5, larg, 1);
    c.fillStyle = TINTA + '0.62)';
    c.fillRect(px0 + ini * larg, y - 2, (Math.min(1, fim) - ini) * larg, 4);
    if (fim > 1) c.fillRect(px0, y - 2, (fim - 1) * larg, 4);
    if (noChao) { c.fillStyle = OURO + '1)'; c.beginPath(); c.arc(px0 + faseAgora * larg, y, 3.4, 0, 6.2832); c.fill(); }
  });
  c.fillStyle = OURO + '0.9)'; c.fillRect(px0 + faseAgora * larg - 0.5, py0 - 4, 1, y1 - py0 + 4);
}
/* texto em caixa alta com as letras afastadas, como os rótulos da página */
function espacado(txt, x, y, folga) { for (const ch of txt) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + folga; } }

/* as cotas: medidas do molde (seção 6 do denominador), em cm, nos pontos em que o Atlas as mede: x da garupa para
   a cabeça, y do chão para cima. C, o comprimento da cabeça, é o módulo: só ele e as suas marcas levam ouro. */
const C_MOD = 57.4;
function desenharCotas(cam) {
  const a = cam.cotas, s = cam.s, P = (x, y) => ponto(cam, 0, y, x - 96);
  const pequeno = PW < 560, corpo = limite(PW * 0.0165, 10.5, 15);
  ctx.font = `400 ${corpo}px Inter, system-ui, sans-serif`; ctx.textBaseline = 'middle'; ctx.lineCap = 'butt';
  // uma cota de A a B (cm), afastada fora cm para o lado da normal; marcas de ouro a cada módulo; rótulo no meio ou numa ponta
  const cota = (A, B, fora, rotulo, o = {}) => {
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    const a0 = [A[0] + nx * fora, A[1] + ny * fora], b0 = [B[0] + nx * fora, B[1] + ny * fora];
    const cor = (o.ouro ? OURO : TINTA) + (o.ouro ? 0.95 : 0.5) * a + ')';
    linha(P(...a0), P(...b0), cor, o.ouro ? 1.5 : 1);
    for (const e of [a0, b0]) linha(P(e[0] - nx * 2.6, e[1] - ny * 2.6), P(e[0] + nx * 2.6, e[1] + ny * 2.6), cor, o.ouro ? 1.5 : 1);
    if (!o.ouro) for (let m = C_MOD; m < L - 1; m += C_MOD) { const c = [a0[0] + ux * m, a0[1] + uy * m]; linha(P(c[0] - nx * 2, c[1] - ny * 2), P(c[0] + nx * 2, c[1] + ny * 2), OURO + 0.95 * a + ')', 1.5); }
    if (rotulo) {
      const t = o.t ?? 0.5, afasta = o.afasta ?? 7, r = P(a0[0] + dx * t + nx * afasta, a0[1] + dy * t + ny * afasta);
      ctx.fillStyle = (o.ouro ? OURO : TINTA) + (o.ouro ? 1 : 0.82) * a + ')'; ctx.textAlign = o.alinha || 'center';
      ctx.fillText(rotulo, r[0], r[1]);
    }
  };
  const n = (v) => String(v).replace('.', ',');
  const rot = (nome, v) => (pequeno ? n(v) : `${nome} ${n(v)}`);
  // a linha de terra
  linha(P(-14, 0), P(226, 0), TINTA + 0.5 * a + ')');
  // alturas: cernelha e garupa, do chão ao dorso; a tracejada mostra a garupa abaixo da cernelha
  cota([118, 0], [118, 151], 0, rot('cernelha', 151), { t: 1 + (corpo * 1.1 / s) / 151, afasta: -3 / s, alinha: 'right' });
  cota([42, 0], [42, 149], 0, rot('garupa', 149), { t: 1 + (corpo * 1.1 / s) / 149, afasta: 0, alinha: 'center' });
  ctx.setLineDash([3, 4]); linha(P(42, 151), P(118, 151), TINTA + 0.4 * a + ')'); ctx.setLineDash([]);
  // vão e costado, na mesma prumada: do chão ao esterno, do esterno ao dorso
  cota([98, 0], [98, 80.6], 0, null); cota([98, 80.6], [98, 141.1], 0, null);
  { const r = P(98, 0); ctx.fillStyle = TINTA + 0.82 * a + ')'; ctx.textAlign = 'center'; ctx.fillText(pequeno ? '80,6 · 60,6' : 'vão 80,6 · costado 60,6', r[0] + (pequeno ? 0 : 0.9 * corpo), r[1] + corpo * 1.25); }
  // comprimento do corpo, abaixo da linha de terra
  cota([154, -(corpo * 2.6 / s)], [0, -(corpo * 2.6 / s)], 0, rot('corpo', 154), { t: 0.8, afasta: -corpo * 1.0 / s });
  // pescoço, da nuca à base; garupa, da anca à ponta da nádega
  cota([133, 134], [176, 185], 15, rot('pescoço', 67), { t: 0.42, afasta: corpo * 1.0 / s, alinha: 'right' });
  cota([2, 112], [52, 138], 0, '55,5', { t: -0.2, afasta: 0, alinha: 'right' });
  // a cabeça: o módulo, em ouro, paralelo à fronte reta
  cota([176, 185], [212.7, 141.3], 9, pequeno ? 'C 57,4' : 'C = cabeça 57,4', { ouro: 1, t: 0.5, afasta: corpo * 0.8 / s, alinha: 'left' });
  // marcas de registro nos cantos do retângulo do corpo: 154 de comprimento por 151 de altura
  for (const [x, y, sx, sy] of [[0, 151, 1, -1], [154, 151, -1, -1]]) { const c = TINTA + 0.5 * a + ')'; linha(P(x, y), P(x + 7 * sx, y), c); linha(P(x, y), P(x, y + 7 * sy), c); }
}

/* ---- o fecho: Pégaso, raio, constelação ----
   O cavalo alado se desfaz em pontos, os pontos caem num raio que toca a linha de terra, e do raio saem para o
   asterismo de Pégaso (o Grande Quadrado, o pescoço até Enif e as patas dianteiras), como no site atual. Tudo é
   função da rolagem: parar de rolar detém a metamorfose onde ela está. Estrelas e linhas: coordenadas de carta
   celeste, de 0 a 1; o terceiro número é a magnitude (menor = mais brilhante). */
const PEG_ESTRELAS = [[0.30, 0.20, 2.4], [0.72, 0.16, 2.1], [0.33, 0.60, 2.5], [0.74, 0.60, 2.8], [0.18, 0.72, 3.4], [0.10, 0.63, 3.5], [0.02, 0.82, 2.4], [0.19, 0.05, 2.9], [0.10, 0.10, 3.5], [0.14, 0.16, 3.9], [0.02, 0.02, 3.8]];
const PEG_LINHAS = [[0, 1], [1, 3], [3, 2], [2, 0], [2, 4], [4, 5], [5, 6], [0, 7], [7, 9], [9, 10], [7, 8]];
const estrelaXY = (i) => [(PEG_ESTRELAS[i][0] - 0.02) / 0.72, (PEG_ESTRELAS[i][1] - 0.02) / 0.8];
/* o raio: uma linha quebrada do alto até o chão, com dois ramos curtos */
const RAIO = [[0.6, 0], [0.43, 0.21], [0.57, 0.25], [0.37, 0.48], [0.54, 0.52], [0.41, 0.75], [0.5, 0.78], [0.45, 1]];
const RAMOS = [[[0.37, 0.48], [0.22, 0.58], [0.26, 0.68]], [[0.54, 0.52], [0.7, 0.61], [0.66, 0.7]]];
let META = null, opacoAntes = '';
function semearMeta() {
  const n = PW < 700 ? 800 : 1300;
  let sem = 20261229; const rnd = () => ((sem = (sem * 1664525 + 1013904223) >>> 0) / 4294967296);
  const M = { n, de: new Int32Array(n), raio: new Float32Array(n * 2), ceu: new Float32Array(n * 2), tipo: new Uint8Array(n), demora: new Float32Array(n), larg: PW };
  const nV = E.malha.nMalha, nFio = E.N - E.nPele;
  // trechos do raio, com o comprimento de cada um, para sortear pontos ao longo dele
  const trechos = [];
  const junta = (linha, peso) => { for (let q = 0; q + 1 < linha.length; q++) trechos.push([linha[q], linha[q + 1], Math.hypot(linha[q + 1][0] - linha[q][0], linha[q + 1][1] - linha[q][1]) * peso]); };
  junta(RAIO, 1); RAMOS.forEach((l) => junta(l, 0.55));
  const total = trechos.reduce((a, b) => a + b[2], 0);
  for (let i = 0; i < n; i++) {
    // de onde sai: do corpo (um vértice da malha) ou de um fio da crina, da cauda ou das penas
    M.de[i] = rnd() < 0.5 ? Math.floor(rnd() * nV) : -1 - (E.nPele + Math.floor(rnd() * nFio));
    let s = rnd() * total, tr = trechos[0];
    for (const c of trechos) { tr = c; if (s < c[2]) break; s -= c[2]; }
    const f = rnd(), fino = (rnd() - 0.5) * (rnd() < 0.8 ? 0.012 : 0.05);
    M.raio[i * 2] = tr[0][0] + (tr[1][0] - tr[0][0]) * f + fino; M.raio[i * 2 + 1] = tr[0][1] + (tr[1][1] - tr[0][1]) * f + fino * 0.4;
    const sorte = rnd();
    if (sorte < 0.2) {          // junto das estrelas
      const e = Math.floor(rnd() * PEG_ESTRELAS.length), q = estrelaXY(e), abre = 0.006 + (4.4 - PEG_ESTRELAS[e][2]) * 0.004;
      M.ceu[i * 2] = q[0] + (rnd() - 0.5) * abre; M.ceu[i * 2 + 1] = q[1] + (rnd() - 0.5) * abre; M.tipo[i] = 2;
    } else if (sorte < 0.8) {   // pó ao longo das linhas
      const l = PEG_LINHAS[Math.floor(rnd() * PEG_LINHAS.length)], a = estrelaXY(l[0]), b = estrelaXY(l[1]), g = rnd();
      M.ceu[i * 2] = a[0] + (b[0] - a[0]) * g + (rnd() - 0.5) * 0.014; M.ceu[i * 2 + 1] = a[1] + (b[1] - a[1]) * g + (rnd() - 0.5) * 0.014; M.tipo[i] = 1;
    } else { M.ceu[i * 2] = -0.25 + rnd() * 1.5; M.ceu[i * 2 + 1] = -0.12 + rnd() * 1.24; M.tipo[i] = 0; }   // céu de fundo
    M.demora[i] = rnd();
  }
  return M;
}
function metamorfose(cam, t) {
  const m = cam.meta || 0, some = m < 0.22 ? '' : (1 - suave(limite((m - 0.25) / 0.07))).toFixed(3);
  if (some !== opacoAntes) { telaP.style.opacity = some; opacoAntes = some; }
  if (m < 0.22) return;
  if (!META || META.larg !== PW) META = semearMeta();
  const M = META, sv = (a, b) => suave(limite((m - a) / (b - a)));
  // onde cabem o raio e a constelação: do teto da cena (logo abaixo do texto, na tela empilhada) até a linha de terra
  const x0 = cam.emp ? PW * 0.06 : GEO.meioX - GEO.largura / 2, x1 = cam.emp ? PW * 0.94 : GEO.meioX + GEO.largura / 2;
  const y0 = cam.teto + 8, y1 = cam.emp ? GEO.chaoY : GEO.chaoY + (PH - GEO.chaoY) * 0.45, meio = (x0 + x1) / 2;
  const rw = Math.min((x1 - x0) * 0.62, (y1 - y0) * 0.46), rx = meio - rw * 0.5, ry = y0, rh = GEO.chaoY - y0;
  const cresce = 0.88 + 0.12 * sv(0.66, 1), ch = Math.min((y1 - y0) * 0.9, (x1 - x0) * 0.9 / 0.95) * cresce, cw = ch * 0.95, cx0 = meio - cw / 2, cy0 = (y0 + y1) / 2 - ch / 2;
  const entra = sv(0.23, 0.29), TINTA_C = 'rgb(242,237,228)', OURO_C = 'rgb(230,200,122)';
  // 1. o raio: cai do alto até o chão, risco a risco, e fica aceso por cerca de meia tela de rolagem, tremendo de
  // leve; só então se desfaz em estrelas
  const cai = sv(0.335, 0.4), fica = sv(0.385, 0.42) * (1 - sv(0.64, 0.7)), estalo = Math.exp(-Math.pow((m - 0.405) / 0.022, 2));
  if (cai > 0.01 && m < 0.71) {
    const treme = estatico ? 0 : 0.5 + 0.5 * Math.sin(t * 23) * Math.sin(t * 7.3), luz = Math.min(1, fica * (0.72 + 0.2 * treme) + estalo);
    // até onde cada linha já foi riscada: o tronco pelo comprimento, os ramos depois do ponto de onde saem
    const risca = (linha, larg, ate) => {
      let total = 0; for (let q = 0; q + 1 < linha.length; q++) total += Math.hypot((linha[q + 1][0] - linha[q][0]) * rw, (linha[q + 1][1] - linha[q][1]) * rh);
      let resta = total * limite(ate); if (resta <= 0) return;
      ctx.beginPath(); ctx.moveTo(rx + linha[0][0] * rw, ry + linha[0][1] * rh);
      for (let q = 0; q + 1 < linha.length && resta > 0; q++) {
        const x0 = rx + linha[q][0] * rw, y0 = ry + linha[q][1] * rh, x1 = rx + linha[q + 1][0] * rw, y1 = ry + linha[q + 1][1] * rh, l = Math.hypot(x1 - x0, y1 - y0), f = Math.min(1, resta / l);
        ctx.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); resta -= l;
      }
      ctx.lineWidth = larg; ctx.stroke();
    };
    const some2 = 1 - sv(0.64, 0.7);
    ctx.save(); ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
    // o halo, largo e fraco, e por cima o risco claro
    ctx.strokeStyle = OURO + 0.2 * luz * some2 + ')'; ctx.shadowColor = OURO + 0.95 * luz * some2 + ')'; ctx.shadowBlur = 26 * luz;
    risca(RAIO, 5 + 3 * luz, cai); RAMOS.forEach((l, q) => risca(l, 3, (cai - (q ? 0.52 : 0.48)) / 0.3));
    ctx.shadowBlur = 10 * luz; ctx.strokeStyle = 'rgba(255,244,214,' + (0.3 + 0.7 * luz) * some2 + ')';
    risca(RAIO, 1.4 + 1.3 * luz, cai); RAMOS.forEach((l, q) => risca(l, 1 + 0.5 * luz, (cai - (q ? 0.52 : 0.48)) / 0.3));
    // onde o raio toca o chão: um clarão deitado na linha de terra, enquanto ele fica aceso
    if (cai > 0.98 && luz > 0.02) { const gx = rx + RAIO[RAIO.length - 1][0] * rw, gy = ry + rh, r0 = rw * (0.7 + 0.5 * estalo), g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r0); g.addColorStop(0, OURO + 0.55 * luz * some2 + ')'); g.addColorStop(1, OURO + '0)'); ctx.shadowBlur = 0; ctx.fillStyle = g; ctx.save(); ctx.translate(gx, gy); ctx.scale(1, 0.16); ctx.beginPath(); ctx.arc(0, 0, r0, 0, 6.2832); ctx.fill(); ctx.restore(); }
    ctx.restore();
  }
  // 2. as linhas do asterismo, que se estendem de estrela a estrela, e as estrelas
  const linhas = sv(0.78, 0.95), astros = sv(0.7, 0.82);
  if (linhas > 0.01) {
    ctx.strokeStyle = OURO + 0.5 * linhas + ')'; ctx.lineWidth = 1; ctx.beginPath();
    for (const [a, b] of PEG_LINHAS) { const p = estrelaXY(a), q = estrelaXY(b); ctx.moveTo(cx0 + p[0] * cw, cy0 + p[1] * ch); ctx.lineTo(cx0 + (p[0] + (q[0] - p[0]) * linhas) * cw, cy0 + (p[1] + (q[1] - p[1]) * linhas) * ch); }
    ctx.stroke();
  }
  if (astros > 0.01) PEG_ESTRELAS.forEach((e, i) => {
    const q = estrelaXY(i), x = cx0 + q[0] * cw, y = cy0 + q[1] * ch, pisca = estatico ? 1 : 1 + 0.14 * Math.sin(t * 1.7 + i * 2.1), raio = (4.7 - e[2]) * limite(cw / 300, 0.9, 2.2) * pisca * astros;
    ctx.strokeStyle = OURO + 0.9 * astros + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - raio * 2.2, y); ctx.lineTo(x + raio * 2.2, y); ctx.moveTo(x, y - raio * 2.2); ctx.lineTo(x, y + raio * 2.2); ctx.stroke();
    ctx.fillStyle = OURO + astros + ')'; ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, raio * 0.42), 0, 6.2832); ctx.fill();
  });
  // 3. os pontos: do cavalo ao raio, do raio ao céu
  const lado = Math.max(1.2, Math.min(1.9, PW / 620));
  for (let passe = 0; passe < 2; passe++) {
    ctx.fillStyle = passe ? OURO_C : TINTA_C;
    for (let i = 0; i < M.n; i++) {
      const dm = M.demora[i], tipo = M.tipo[i];
      // os pontos vão do cavalo ao raio depressa, quase em linha, e só deixam o raio quando ele se apaga
      let e1 = limite((m - 0.27 - 0.035 * dm) / 0.085), e2 = limite((m - 0.655 - 0.04 * dm) / 0.11);
      e1 = e1 * e1 * (3 - 2 * e1); e2 = e2 * e2 * (3 - 2 * e2);
      const ouro = e1 * (1 - e2) + (tipo === 2 ? e2 : 0);
      if ((ouro >= 0.5) !== (passe === 1)) continue;
      const d = M.de[i], o = (d >= 0 ? d : -1 - d) * 3, fonte = d >= 0 ? E.V : E.pos, de = ponto(cam, fonte[o], fonte[o + 1], fonte[o + 2]);
      // no caminho, cada ponto faz uma curva própria, que some na chegada
      const curva = (dm - 0.5) * 2, c1 = Math.sin(e1 * Math.PI) * curva * rw * 0.16, c2 = Math.sin(e2 * Math.PI) * curva * cw * 0.07;
      let x = de[0] + (rx + M.raio[i * 2] * rw - de[0]) * e1 + c1, y = de[1] + (ry + M.raio[i * 2 + 1] * rh - de[1]) * e1;
      x += (cx0 + M.ceu[i * 2] * cw - x) * e2 + c2; y += (cy0 + M.ceu[i * 2 + 1] * ch - y) * e2 - Math.abs(c2) * 0.5;
      const fim = tipo === 2 ? 0.95 : tipo === 1 ? 0.4 : 0.26 + 0.2 * dm;
      // o céu de fundo não passa por cima do texto: fora da área do desenho, o ponto some na chegada
      const dentro = x >= x0 - 12 && x <= x1 + 12 && y >= y0 - 2;
      // no caminho do raio às estrelas os pontos quase se apagam: o raio se desfaz e a constelação acende, sem nuvem de poeira entre os dois
      ctx.globalAlpha = entra * (mistura(0.5, 0.92, e1) * (1 - e2) + (dentro ? fim : 0) * e2) * (1 - 0.78 * Math.sin(e2 * Math.PI)) * (1 - 0.45 * Math.sin(e1 * Math.PI));
      const l = lado * (tipo === 2 ? 1 + 0.5 * e2 : 1 - 0.25 * e2);
      ctx.fillRect(x - l / 2, y - l / 2, l, l);
    }
  }
  ctx.globalAlpha = 1;
}
/* ---- o céu do Olimpo: um entardecer acima das nuvens ----
   Um canvas próprio, atrás do texto. No salto, a tela fica presa e o cavalo sobe: o teto de nuvens desce sobre a
   noite da página, a tela atravessa a nuvem e sai por cima dela, e a linha do horizonte, acesa, desce até o lugar.
   Acima do horizonte, o céu vai do âmbar ao índigo, com fiapos de nuvem alta e as primeiras estrelas; abaixo, um mar
   de nuvens em bancos, dos distantes, acesos, aos próximos, à sombra, com a borda de cima em contraluz. Na saída da cena, anoitece: o céu
   volta ao escuro da página antes da ficha, do raio e da constelação.
   sobe: 0 a 1, a travessia. noite: 0 a 1. horiz: a altura do horizonte no lugar, de 0 (pé da tela) a 1. sol: x de 0 a 1. */
const telaCeu = document.getElementById('ceu'), telaVeu = document.getElementById('veuCeu');
const FRAG_CEU = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform float uT, uSobe, uNoite, uHoriz, uSol, uNome; uniform vec4 uTexto;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * ruido(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return s; }
float fbm3(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * ruido(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return s; }
const vec3 FUNDO = vec3(0.043, 0.051, 0.063);
const vec3 ZENITE = vec3(0.045, 0.072, 0.150), INDIGO = vec3(0.105, 0.160, 0.305), MALVA = vec3(0.350, 0.230, 0.330);
const vec3 ROSA = vec3(0.715, 0.375, 0.330), AMBAR = vec3(0.965, 0.735, 0.400), CHAMP = vec3(1.0, 0.890, 0.640);
const vec3 SOMBRA = vec3(0.066, 0.086, 0.150), BRUMA = vec3(0.225, 0.225, 0.315);
void main() {
  vec2 uv = gl_FragCoord.xy / uRes; float asp = uRes.x / uRes.y, x = (uv.x - uSol) * asp;
  float s = uSobe;
  // 1. o teto de nuvens que desce sobre a noite: acima da frente, nuvem; abaixo, a página
  // a bruma de dentro da nuvem: duas camadas que passam para baixo, em velocidades diferentes, enquanto a tela sobe
  // a bruma de dentro da nuvem: fios esticados na vertical, que passam depressa para baixo enquanto a tela sobe
  float b1 = fbm(vec2(uv.x * asp * 3.4 + 0.35 * sin(uv.y * 2.2 + s * 9.0), uv.y * 0.62 + s * 13.0 + uT * 0.012)), b2 = fbm3(vec2(uv.x * asp * 1.1 + 5.0, uv.y * 0.5 + s * 6.5));
  float bruma = smoothstep(0.3, 0.74, b1 * 0.66 + b2 * 0.46);
  float frente = mix(1.35, -0.6, smoothstep(0.0, 0.24, s)) + 0.2 * (fbm3(vec2(uv.x * asp * 2.4, s * 5.0 + uT * 0.03)) - 0.5);
  float dentro = smoothstep(0.0, 0.26, uv.y - frente + 0.22 * (b1 - 0.5));
  // 2. o horizonte: muito acima da tela dentro da nuvem; desce até o lugar quando a tela sai por cima dela
  float e = clamp((s - 0.2) / 0.8, 0.0, 1.0); e = 1.0 - pow(1.0 - e, 2.4);
  float hz = mix(1.62, uHoriz, e);
  // o horizonte não é uma régua: os topos das nuvens distantes sobem e descem nele
  float xx = uv.x * asp;
  float d = uv.y - hz;
  float lado = exp(-abs(x) * 1.25);
  float ds = max(d, 0.0);
  // o céu: do âmbar, junto do horizonte, ao índigo
  vec3 cor = mix(AMBAR, ROSA, smoothstep(0.0, 0.055, ds) * (1.0 - 0.35 * lado));
  cor = mix(cor, MALVA, smoothstep(0.022, 0.115, ds));
  cor = mix(cor, INDIGO, smoothstep(0.075, 0.34, ds));
  cor = mix(cor, ZENITE, smoothstep(0.34, 0.95, ds));
  // longe do sol o horizonte esfria
  cor = mix(cor, mix(MALVA, INDIGO, smoothstep(0.0, 0.3, ds)), (1.0 - lado) * 0.55 * (1.0 - smoothstep(0.0, 0.3, ds)));
  // o clarão do sol recém-posto e os raios que sobem dele
  float dist = length(vec2(x, ds * 1.25));
  vec3 luz = CHAMP * (0.5 * exp(-dist * 9.5) + 0.30 * exp(-ds * 38.0) * lado);
  float ang = atan(x, ds + 0.03), raios = fbm3(vec2(ang * 5.0, 1.7)) * fbm3(vec2(ang * 13.0 + uT * 0.015, 4.1));
  luz += AMBAR * raios * 0.34 * exp(-dist * 2.3) * smoothstep(0.0, 0.05, ds);
  // fiapos de nuvem alta: acesos por baixo perto do horizonte, cinzentos lá em cima
  vec2 pc = vec2(xx * 1.5 + uT * 0.006, ds * 8.5 + s * 1.5);
  float fiapo = smoothstep(0.52, 0.80, fbm(pc + 0.6 * fbm3(pc * 0.7))) * smoothstep(0.03, 0.14, ds) * (1.0 - smoothstep(0.5, 0.9, ds));
  vec3 corFiapo = mix(mix(ROSA, AMBAR, 0.45), vec3(0.30, 0.33, 0.48), smoothstep(0.06, 0.34, ds));
  // as primeiras estrelas, no alto; mais delas quando anoitece
  vec2 ce = gl_FragCoord.xy / max(2.0, uRes.x / 330.0), ci = floor(ce), cf = fract(ce) - 0.5;
  float sorte = h21(ci + 7.0), pisca = 0.72 + 0.28 * sin(uT * (0.7 + sorte * 1.6) + sorte * 40.0);
  float estrela = step(0.955 - 0.03 * uNoite, sorte) * smoothstep(0.36, 0.08, length(cf + (vec2(h21(ci + 1.0), h21(ci + 2.0)) - 0.5) * 0.5)) * pisca;
  estrela *= smoothstep(0.26, 0.62, ds) * (0.5 + 0.5 * uNoite) * (1.0 - fiapo);
  // por trás do texto, o céu fica liso e um pouco mais fundo
  // (só com o nome na tela: enquanto o horizonte desce, o clarão passa inteiro por ali)
  vec2 dt = max(uTexto.xy - uv, uv - uTexto.zw); dt.x *= 0.4; float noTexto = (1.0 - smoothstep(0.0, 0.12, max(dt.x, dt.y))) * uNome;
  float calma = 1.0 - 0.8 * noTexto, junto = (1.0 - smoothstep(0.0, 0.045, max(dt.x, dt.y))) * uNome;
  cor *= 1.0 - 0.22 * noTexto;
  cor = mix(cor, MALVA * 0.62, 0.85 * uNome * (1.0 - smoothstep(0.0, 0.03, max(dt.x, dt.y))) * (1.0 - smoothstep(0.0, 0.1, ds)));   // se o texto chegar ao horizonte, ali o âmbar cede
  cor += luz * (1.0 - 0.8 * junto);
  cor = mix(cor, corFiapo, fiapo * 0.5 * calma);
  cor += vec3(0.95, 0.93, 0.86) * estrela * calma;
  // o mar de nuvens: bancos em camadas, dos mais distantes, colados ao horizonte e acesos pela névoa, aos mais
  // próximos, grandes e à sombra. Cada um tem o topo em gomos, a borda de cima em contraluz e passa devagar.
  float fundoNuvem = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i) / 5.0, f2 = fi * fi;
    float xi = xx * mix(6.5, 1.15, fi) + float(i) * 13.7 + uT * mix(0.002, 0.011, fi);
    float gomo = 0.0, am = 0.5, fq = 1.0;
    for (int o = 0; o < 4; o++) { gomo += am * abs(2.0 * ruido(vec2(xi * fq, float(i) * 3.1 + float(o) * 7.7)) - 1.0); am *= 0.5; fq *= 2.1; }
    float topo = hz - mix(1.5, 0.42, e * e) * pow(fi, 1.6) + mix(0.011, 0.085, f2) * (gomo * 1.9 - 0.55) + mix(0.008, 0.07, fi) * (fbm3(vec2(xi * 0.33 + 40.0, float(i) * 9.0)) - 0.5) * 2.0;
    float tn = topo - uv.y, m = smoothstep(0.0, mix(0.004, 0.014, fi), tn);
    float tex = fbm3(vec2(xi * 1.7, uv.y * mix(40.0, 9.0, fi) + float(i) * 5.0));
    float corpo = smoothstep(0.0, mix(0.012, 0.085, fi), tn + (tex - 0.5) * mix(0.008, 0.05, fi));
    vec3 acesa = mix(mix(MALVA, ROSA, 0.3 + 0.35 * lado), BRUMA * 0.85, fi);
    vec3 naSombra = mix(mix(MALVA, SOMBRA, 0.6), SOMBRA * 0.6, fi);
    vec3 banco = mix(acesa, naSombra, corpo) * (0.86 + 0.28 * tex);
    banco += mix(AMBAR, CHAMP, 0.4 * lado) * exp(-max(tn, 0.0) / mix(0.0028, 0.009, fi)) * (0.9 - 0.5 * fi) * (0.2 + 0.8 * lado);
    banco = mix(banco, banco * 0.82, noTexto);
    cor = mix(cor, banco, m);
    if (i == 5) fundoNuvem = smoothstep(0.2, 0.85, tn);
  }
  // dentro da nuvem: bruma escura que clareia de cima, quando a saída está perto
  // (a luz do entardecer já desce por ela, do alto, desde a entrada)
  float alto = smoothstep(0.1, 1.05, uv.y), perto = smoothstep(0.08, 0.5, s);
  vec3 nev = mix(vec3(0.030, 0.038, 0.074), mix(vec3(0.20, 0.215, 0.33), mix(MALVA, ROSA, 0.55) * 1.05, alto * (0.35 + 0.65 * perto)), bruma);
  nev += mix(ROSA, AMBAR, 0.6) * (0.1 + 0.5 * perto) * alto * alto * (0.25 + 0.75 * bruma);
  cor = mix(cor, nev, fundoNuvem);
  // a parte de baixo do teto de nuvens, onde ele encosta na noite
  cor = mix(mix(FUNDO, BRUMA, 0.2 + 0.25 * bruma), cor, smoothstep(0.02, 0.34, uv.y - frente));
  // anoitece: o alto escurece primeiro, o horizonte por último
  float nl = clamp(uNoite * 1.7 - 0.7 * exp(-abs(d) * 5.0), 0.0, 1.0);
  cor = mix(cor, FUNDO, nl * nl * (3.0 - 2.0 * nl));
  gl_FragColor = vec4(cor * dentro, dentro);
}`;
let GC = null;
function iniciarCeu() {
  if (!telaCeu) return null;
  const gl = telaCeu.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG_CEU));
  gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.useProgram(p);
  const U = {}; for (const n of ['uRes', 'uT', 'uSobe', 'uNoite', 'uHoriz', 'uSol', 'uNome', 'uTexto']) U[n] = gl.getUniformLocation(p, n);
  return { gl, U };
}
try { GC = iniciarCeu(); } catch (erro) { GC = null; }
const ctxCeu = GC || !telaCeu ? null : telaCeu.getContext('2d'), ctxVeu = telaVeu ? telaVeu.getContext('2d') : null;
const CEU = { horiz: 0.16, sol: 0.5, texto: [2, 2, 2, 2], ativo: false, veu: -1, classe: null, chave: '', nome: 0, tNome: null };
/* o céu sem WebGL: só as faixas de cor, paradas */
function ceu2d(w, h, e) {
  const c = ctxCeu, yh = h * (1 - CEU.horiz), g = c.createLinearGradient(0, 0, 0, h), p = (y) => limite(y / h);
  c.clearRect(0, 0, w, h);
  g.addColorStop(0, '#11162E'); g.addColorStop(p(yh * 0.45), '#262954'); g.addColorStop(p(yh * 0.8), '#623D5E'); g.addColorStop(p(yh * 0.93), '#C26B4D'); g.addColorStop(p(yh), '#F6BB66');
  g.addColorStop(p(yh + 1), '#3E3552'); g.addColorStop(p(yh + (h - yh) * 0.5), '#191C2C'); g.addColorStop(1, '#0E1014');
  c.globalAlpha = e.sobe * (1 - e.noite); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
}
function ceu(e, t) {
  const ativo = e.sobe > 0.001 && e.noite < 0.999;
  if (ativo !== CEU.ativo) { CEU.ativo = ativo; telaCeu.style.display = ativo ? 'block' : ''; if (veu) veu.classList.toggle('veu--ceu', ativo); }
  // o topo da página perde o fundo escuro enquanto o céu está atrás dele
  const classe = ativo && e.sobe > 0.3 && e.noite < 0.55;
  if (classe !== CEU.classe) { CEU.classe = classe; document.documentElement.classList.toggle('com-ceu', classe); }
  if (veu && e.veu !== CEU.veu) { CEU.veu = e.veu; veu.style.opacity = e.veu >= 0.999 ? '' : e.veu.toFixed(3); }
  // a calma do céu por trás do texto entra e sai com ele, no mesmo tempo
  { const dt = CEU.tNome == null || estatico ? 1 : limite(t - CEU.tNome, 0, 0.1); CEU.tNome = t; CEU.nome = estatico ? e.nome : limite(CEU.nome + (e.nome ? 1 : -1) * dt * 2.6); }
  if (!ativo) return;
  const k = Math.min(1, 760 / PW), w = Math.max(2, Math.round(PW * k)), h = Math.max(2, Math.round(PH * k));
  if (telaCeu.width !== w || telaCeu.height !== h) { telaCeu.width = w; telaCeu.height = h; CEU.chave = ''; }
  // parado, o céu só é refeito quando algo muda
  const chave = estatico ? [e.sobe.toFixed(4), e.noite.toFixed(4), e.nome, CEU.horiz, CEU.sol, CEU.texto.join()].join() : '';
  if (!estatico || chave !== CEU.chave) {
    CEU.chave = chave;
    if (GC) {
      const { gl, U } = GC;
      gl.viewport(0, 0, w, h); gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uT, t); gl.uniform1f(U.uSobe, e.sobe); gl.uniform1f(U.uNoite, e.noite);
      gl.uniform1f(U.uHoriz, CEU.horiz); gl.uniform1f(U.uSol, CEU.sol); gl.uniform1f(U.uNome, suave(CEU.nome)); gl.uniform4fv(U.uTexto, CEU.texto);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (ctxCeu) ceu2d(w, h, e);
  }
  // na tela empilhada, a faixa do pé repete o céu que está atrás dela, para o texto que passa por baixo não aparecer
  if (ctxVeu && FAIXA > 0 && e.veu > 0.001) {
    const alt = telaVeu.clientHeight, hv = Math.max(1, Math.round(alt * k));
    if (telaVeu.width !== w || telaVeu.height !== hv) { telaVeu.width = w; telaVeu.height = hv; }
    ctxVeu.fillStyle = '#0B0D10'; ctxVeu.fillRect(0, 0, w, hv); ctxVeu.drawImage(telaCeu, 0, h - hv, w, hv, 0, 0, w, hv);   // opaca sempre: onde o céu ainda não chegou, a noite da página
  }
}

/* ---- WebGL ----
   1. A malha do corpo, opaca, na cor do fundo: esconde o que passa por trás do animal. O traço nasce nela mesma,
      onde a superfície vira de lado para quem olha (o contorno), com largura constante na tela.
   2. Os fios (crina, topete, cauda e penas), em linhas. */
const FUNDO = [11 / 255, 13 / 255, 16 / 255], TRACO = [0.90, 0.875, 0.83], OURO_GL = [0.79, 0.64, 0.2], CHAMP_GL = [0.96, 0.86, 0.6];
const PROJ = `
uniform mat3 uR; uniform vec3 uAlvo; uniform vec2 uCentro, uRes, uNF; uniform float uS, uD;
// posição na vista (z cresce para a câmera) -> recorte homogêneo; recuo aproxima o ponto da câmera na profundidade
vec4 projeta(vec3 v, float recuo) {
  float w = uD - v.z, wp = max(w - recuo, uNF.x * 0.5);
  float a = (uNF.y + uNF.x) / (uNF.y - uNF.x), b = -2.0 * uNF.y * uNF.x / (uNF.y - uNF.x);
  vec2 c0 = vec2(uCentro.x / uRes.x * 2.0 - 1.0, 1.0 - uCentro.y / uRes.y * 2.0);
  return vec4(c0 * w + v.xy * (uS * uD * 2.0) / uRes, (a + b / wp) * w, w);
}`;
const VERT_MALHA = `
attribute vec3 aV, aN; attribute float aOuro, aFora;
${PROJ}
varying vec3 vN, vV; varying float vOuro, vFora;
void main() {
  vec3 v = uR * (aV - uAlvo);
  vN = uR * aN; vV = vec3(-v.xy, uD - v.z); vOuro = aOuro; vFora = aFora;
  gl_Position = projeta(v, 0.0);
}`;
const FRAG_MALHA = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vN, vV; varying float vOuro, vFora;
uniform vec3 uFundo, uTraco, uOuro, uChamp, uLuz; uniform float uEsp, uVolume, uCheio;
void main() {
  vec3 n = normalize(vN);
  float nv = abs(dot(n, normalize(vV)));
#ifdef DERIV
  // nv cai a zero no contorno; dividido pela sua variação na tela, dá a distância até ele, em pixels
  float d = nv / max(length(vec2(dFdx(nv), dFdy(nv))), 0.0004);
  float t = (1.0 - smoothstep(uEsp - 0.8, uEsp + 0.8, d)) * (1.0 - smoothstep(0.45, 0.7, nv));
#else
  float t = 1.0 - smoothstep(0.16, 0.34, nv);
#endif
  t *= mix(vFora, 1.0, vOuro);
  if (!gl_FrontFacing) n = -n;
  vec3 base = uFundo + vec3(0.9, 0.92, 1.0) * uVolume * max(0.0, dot(n, uLuz));
  base = mix(base, uOuro, vOuro);
  // sobre o céu o corpo deixa de ser opaco: escurece o que está atrás dele, e o traço continua inteiro
  float a = mix(uCheio, 1.0, max(t, vOuro));
  gl_FragColor = vec4(mix(base, mix(uTraco, uChamp, vOuro), t) * a, a);
}`;
const VERT_FIO = `
attribute vec3 aPos; attribute float aLuz;
${PROJ}
uniform float uAlfa; varying float vA;
void main() { vA = aLuz * uAlfa; gl_Position = projeta(uR * (aPos - uAlvo), 2.5); }`;
const FRAG_FIO = `
precision mediump float; varying float vA; uniform vec3 uTraco;
void main() { gl_FragColor = vec4(uTraco * vA, vA); }`;

const PROJ_U = ['uR', 'uAlvo', 'uCentro', 'uRes', 'uNF', 'uS', 'uD'];
function iniciarGL() {
  const gl = telaP.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const deriv = gl.getExtension('OES_standard_derivatives');
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const programa = (v, f, atributos, uniformes) => {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
    atributos.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const U = {}; for (const n of [...PROJ_U, ...uniformes]) U[n] = gl.getUniformLocation(p, n);
    return { p, U };
  };
  const malha = programa(VERT_MALHA, (deriv ? '#extension GL_OES_standard_derivatives : enable\n#define DERIV\n' : '') + FRAG_MALHA, ['aV', 'aN', 'aOuro', 'aFora'], ['uFundo', 'uTraco', 'uOuro', 'uChamp', 'uLuz', 'uEsp', 'uVolume', 'uCheio']);
  const fio = programa(VERT_FIO, FRAG_FIO, ['aPos', 'aLuz'], ['uAlfa', 'uTraco']);
  const buf = (alvo, dados, uso) => { const b = gl.createBuffer(); gl.bindBuffer(alvo, b); gl.bufferData(alvo, dados, uso); return b; };
  const A = gl.ARRAY_BUFFER, I = gl.ELEMENT_ARRAY_BUFFER;
  const B = {
    V: buf(A, E.V, gl.DYNAMIC_DRAW), N: buf(A, E.VN, gl.DYNAMIC_DRAW), ouro: buf(A, E.vOuro, gl.DYNAMIC_DRAW), fora: buf(A, E.vFora, gl.STATIC_DRAW), tri: buf(I, E.malha.idx, gl.STATIC_DRAW),
    pos: buf(A, E.pos, gl.DYNAMIC_DRAW), luz: buf(A, E.luz, gl.DYNAMIC_DRAW), lin: buf(I, E.linhas, gl.STATIC_DRAW),
  };
  gl.useProgram(malha.p);
  gl.uniform3fv(malha.U.uFundo, FUNDO); gl.uniform3fv(malha.U.uTraco, TRACO); gl.uniform3fv(malha.U.uOuro, OURO_GL); gl.uniform3fv(malha.U.uChamp, CHAMP_GL);
  { const v = [-0.42, 0.66, 0.62], l = Math.hypot(...v); gl.uniform3fv(malha.U.uLuz, v.map((c) => c / l)); }
  gl.useProgram(fio.p); gl.uniform3fv(fio.U.uTraco, TRACO);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  return { gl, malha, fio, B };
}

let G = null;
try { G = iniciarGL(); } catch (erro) { G = null; }
estatico = parado || !G;
document.documentElement.classList.toggle('estatico', estatico);
const ctx2d = G ? null : telaP.getContext('2d');
let dpr = 1;
function medir() {
  dpr = Math.min(devicePixelRatio || 1, G ? 2 : 1.5);
  PW = Math.max(1, palco.clientWidth); PH = Math.max(1, palco.clientHeight);
  topoPx = topo ? topo.getBoundingClientRect().height : 60;
  const w = Math.round(PW * dpr), h = Math.round(PH * dpr);
  if (telaP.width !== w || telaP.height !== h) { telaP.width = w; telaP.height = h; }
  if (G) G.gl.viewport(0, 0, telaP.width, telaP.height);
  const dc = Math.min(devicePixelRatio || 1, 2), wc = Math.round(PW * dc), hc = Math.round(PH * dc);
  if (telaT.width !== wc || telaT.height !== hc) { telaT.width = wc; telaT.height = hc; }
  medirCenas(); pautaLida = '';
}

function quadro(t, comPose) {
  empurrar();
  const c = cenaAtual(progresso());
  if (comPose) { const p = pose(c, t); posar(E, p); quadro.pose = p; quadro.fase = p.fase % 1; }
  const cam = camara(c, t), noCeu = estadoDoCeu(c);
  faixaDaLente(cam.lente);
  ceu(noCeu, t);
  // sobre o céu o corpo do cavalo é uma silhueta quase opaca, no índigo da sombra das nuvens: o horizonte não aparece
  // através dele. Fora dali, opaco na cor do fundo.
  const noAlto = CEU.ativo ? suave(limite(noCeu.sobe / 0.25)) * (1 - noCeu.noite) : 0, cheio = CEU.ativo || noCeu.veu < 1 ? mistura(0.62, 0.94, noAlto) : 1;
  if (G) {
    const { gl, malha, fio, B } = G, A = gl.ARRAY_BUFFER;
    const proj = (u) => { gl.uniformMatrix3fv(u.uR, false, cam.R); gl.uniform3fv(u.uAlvo, cam.alvo); gl.uniform2f(u.uCentro, cam.cx, cam.cy); gl.uniform2f(u.uRes, PW, PH); gl.uniform2f(u.uNF, cam.perto, cam.longe); gl.uniform1f(u.uS, cam.s); gl.uniform1f(u.uD, cam.D); };
    const atr = (l, b, n, dados) => { gl.bindBuffer(A, b); if (dados && comPose) gl.bufferSubData(A, 0, dados); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); };
    gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // 1. o corpo, opaco, com o contorno
    gl.useProgram(malha.p); gl.disable(gl.BLEND);
    atr(0, B.V, 3, E.V); atr(1, B.N, 3, E.VN); atr(2, B.ouro, 1, E.vOuro); atr(3, B.fora, 1);
    proj(malha.U); gl.uniform1f(malha.U.uEsp, 2 * 1.05 * dpr); gl.uniform1f(malha.U.uVolume, 0.04);
    gl.uniform3f(malha.U.uFundo, mistura(FUNDO[0], 0.05, noAlto), mistura(FUNDO[1], 0.062, noAlto), mistura(FUNDO[2], 0.115, noAlto));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.tri);
    if (cheio < 1) {
      // sobre o céu: primeiro só a profundidade, depois a cor da superfície da frente, uma vez, misturada ao que há atrás
      gl.uniform1f(malha.U.uCheio, cheio);
      gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, E.malha.idx.length, gl.UNSIGNED_SHORT, 0);
      gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.depthMask(false); gl.depthFunc(gl.EQUAL);
      gl.drawElements(gl.TRIANGLES, E.malha.idx.length, gl.UNSIGNED_SHORT, 0);
      gl.depthFunc(gl.LEQUAL);
    } else { gl.uniform1f(malha.U.uCheio, 1); gl.drawElements(gl.TRIANGLES, E.malha.idx.length, gl.UNSIGNED_SHORT, 0); }
    // 2. os fios
    gl.useProgram(fio.p); gl.enable(gl.BLEND); gl.depthMask(false);
    gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
    atr(0, B.pos, 3, E.pos); atr(1, B.luz, 1, E.luz);
    proj(fio.U); gl.uniform1f(fio.U.uAlfa, 0.8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.lin);
    // a cauda e as penas ficam atrás do que o corpo esconde; a crina e o topete caem do lado da câmera, por cima do pescoço
    const [c0, c1] = E.faixas.crina, resto = E.linhas.length - c1;
    gl.drawElements(gl.LINES, resto, gl.UNSIGNED_SHORT, c1 * 2);
    gl.disable(gl.DEPTH_TEST); gl.drawElements(gl.LINES, c1 - c0, gl.UNSIGNED_SHORT, c0 * 2); gl.enable(gl.DEPTH_TEST);
  } else {
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0); ctx2d.clearRect(0, 0, PW, PH);
    desenhar(ctx2d, E, cam);
  }
  tracos(cam, t, quadro.pose);
  leitura(quadro.fase || 0); desenharPauta(quadro.fase || 0);
}

/* ---- a leitura quadro a quadro: a legenda, o contador e os botões da cena da passada ---- */
const LEGENDAS = { lateral: ['APOIO LATERAL', 'dois cascos do mesmo lado'], diagonal: ['APOIO DIAGONAL', 'dois cascos em diagonal'], triplice: ['TRÍPLICE APOIO', 'três cascos no chão'] };
const elLegenda = document.getElementById('legenda'), elContador = document.getElementById('contador');
const bAnterior = document.getElementById('qAnterior'), bProximo = document.getElementById('qProximo'), bMovimento = document.getElementById('qMovimento');
let lido = '';
function leitura(fase) {
  const q = quadroDaFase(fase), estado = estadoDe(fase), chave = q + estado;
  if (chave === lido || !LEGENDAS[estado]) return;
  lido = chave;
  elLegenda.innerHTML = `<b>${LEGENDAS[estado][0]}</b> &middot; ${LEGENDAS[estado][1]}`;
  elLegenda.classList.toggle('e-ouro', estado === 'triplice');
  elContador.textContent = `QUADRO ${String(q + 1).padStart(2, '0')} DE ${N_QUADROS}`;
}
let redesenhar = () => {};
function ajustarBotoes() {
  bMovimento.textContent = passada.pausa ? 'VER EM MOVIMENTO' : 'PAUSAR';
  bMovimento.hidden = estatico;   // sem movimento, só os quadros
  elLegenda.setAttribute('aria-live', passada.pausa ? 'polite' : 'off');
  if (passada.pausa) leitura(faseDoQuadro(passada.k));
  redesenhar();
}
function irAoQuadro(passo) {
  if (!passada.pausa) passada.k = quadroDaFase(fasePassada);
  passada.k = (passada.k + passo + N_QUADROS) % N_QUADROS; passada.pausa = true; ajustarBotoes();
}
bAnterior.addEventListener('click', () => irAoQuadro(-1));
bProximo.addEventListener('click', () => irAoQuadro(1));
bMovimento.addEventListener('click', () => { if (!passada.pausa) passada.k = quadroDaFase(fasePassada); passada.pausa = !passada.pausa; ajustarBotoes(); });

/* o QR da ficha de demonstração: um desenho de exemplo, sem destino (três cantos de busca e módulos sorteados) */
{
  const qr = document.getElementById('qr');
  if (qr) {
    const n = 25, canto = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    const noCanto = (x, y) => { const cx = x < 7 ? x : x - (n - 7), cy = y < 7 ? y : y - (n - 7); return cx === 0 || cx === 6 || cy === 0 || cy === 6 || (cx >= 2 && cx <= 4 && cy >= 2 && cy <= 4); };
    let sem = 20261229; const rnd = () => ((sem = (sem * 1664525 + 1013904223) >>> 0) / 4294967296);
    let h = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const moldura = x < 8 && y < 8 || x >= n - 8 && y < 8 || x < 8 && y >= n - 8; if (canto(x, y) ? noCanto(x, y) : !moldura && rnd() < 0.46) h += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`; }
    qr.innerHTML = h;
  }
}


medir();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(medir);
addEventListener('load', medir);
// a página muda de altura quando uma pergunta abre ou a letra carrega: as cenas são medidas de novo
if (typeof ResizeObserver === 'function') new ResizeObserver(() => { medirCenas(); redesenhar(); }).observe(document.getElementById('conteudo'));
ajustarBotoes();
if (!estatico) {
  // roda sempre; se a máquina não acompanha, a pose passa a ser refeita quadro sim, quadro não
  let visivel = true, lento = 0, par = 0, antes = 0;
  document.addEventListener('visibilitychange', () => { visivel = !document.hidden; });
  addEventListener('resize', medir);
  const laco = (ms) => {
    requestAnimationFrame(laco);
    if (!visivel) return;
    const dt = ms - antes; antes = ms;
    if (dt > 30 && dt < 500) lento = Math.min(40, lento + 1); else if (lento > 0) lento -= 0.25;
    giro.x += (giro.alvoX - giro.x) * 0.06; giro.y += (giro.alvoY - giro.y) * 0.06;
    par ^= 1;
    quadro(ms / 1000, lento < 20 || par === 1);
  };
  requestAnimationFrame(laco);
} else {
  // sem WebGL ou com movimento reduzido: um quadro parado por estado, refeito ao rolar e ao redimensionar
  let pedido = 0;
  const refaz = () => { if (pedido) return; pedido = requestAnimationFrame(() => { pedido = 0; quadro(1.26, true); }); };
  addEventListener('scroll', refaz, { passive: true });
  addEventListener('resize', () => { medir(); refaz(); });
  redesenhar = refaz;
  refaz();
}
