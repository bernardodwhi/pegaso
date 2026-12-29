/* Pégaso: a página. Um palco, um só cavalo, sempre na tela, que marcha quando a página rola.
   O cavalo é um desenho em traço fino: o contorno do corpo, a crina e a cauda em fios. Ouro, só no casco em apoio e
   no triângulo que liga três cascos no chão. Ele tem cerca de um terço da altura da tela e anda sobre uma linha de
   terra única. A rolagem conduz a passada: rolar faz marchar, parar detém o cavalo no quadro em que está, depois de
   um embalo curto. Com os controles da passada à vista, o ciclo para num tríplice apoio e pode ser lido quadro a
   quadro. Depois ele para de perfil, com as cotas do molde. Só no fecho ele salta e as asas abrem.
   Em tela larga o cavalo fica à direita do texto. Em tela alta ou estreita ele anda numa faixa ao pé da tela e o
   texto corre por cima dela. Com WebGL, o contorno sai da malha; sem ele, o mesmo desenho sai parado em Canvas 2D. */
import { criar, posar, rotacao, apoios, MARCHA, DISTANCIA } from './nucleo.js';
import { desenhar } from './desenho2d.js';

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
   alto: 1 na cena em que o conjunto pode subir acima da faixa do cavalo (o salto, com as asas). */
const ANDA = { passo: 1, salto: 0, asa: 0, ergue: 0, forca: 0, asaLuz: 0, cascos: 1 };
const chao = { guinada: 84, arfagem: 12, alvo: [0, 80, 2], D: DISTANCIA, pose: ANDA, apoio: 1 };
const DEF = {
  heroi: chao,
  passada: chao,
  medida: { guinada: 90, arfagem: 0, alvo: [0, 96, 6], D: 2400, pose: { ...ANDA, passo: 0, cascos: 0 }, medida: 1 },
  olimpo: chao,
  fecho: { ...chao, guinada: 80, pose: { passo: 0, salto: 1, asa: 1, ergue: 1, forca: 0.8, asaLuz: 1, cascos: 0 }, alto: 1 },
};
const secoes = [...document.querySelectorAll('[data-cena]')];
const CENAS = secoes.map((s) => ({ nome: s.dataset.cena, ...DEF[s.dataset.cena] }));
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
for (const c of CENAS) {
  const R = giroDaVista(c.guinada * grau, c.arfagem * grau), b = [1e9, -1e9, 1e9, -1e9];
  const junta = (q) => { if (q[0] < b[0]) b[0] = q[0]; if (q[0] > b[1]) b[1] = q[0]; if (q[1] < b[2]) b[2] = q[1]; if (q[1] > b[3]) b[3] = q[1]; };
  for (const fase of c.pose.passo ? [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] : [0]) for (const batida of c.pose.forca ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0]) {
    posar(E, { fase, batida, tempo: 1.26, ...c.pose });
    for (let v = 0; v < E.malha.nMalha; v += 2) junta(naVista(c, R, E.V[v * 3], E.V[v * 3 + 1], E.V[v * 3 + 2]));
    for (let i = 0; i < E.N; i++) if (E.luz[i] > 0) junta(naVista(c, R, E.pos[i * 3], E.pos[i * 3 + 1], E.pos[i * 3 + 2]));   // fios e, quando acesas, as asas
  }
  const g = naVista(c, R, 0, 0, c.alvo[2]);
  c.gy = g[1]; c.dx = (b[0] + b[1]) / 2; c.larg = (b[1] - b[0]) * 1.04; c.acima = (b[3] - g[1]) * 1.03; c.abaixo = Math.max(0, g[1] - b[2]);
  // na cena de medida entram as cotas, com margem para as linhas e os números
  if (c.medida) { c.larg += 52; c.acima += 14; c.abaixo += 30; }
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
let estatico = false;   // sem WebGL ou com movimento reduzido: a página só desenha quadros parados

/* ---- o palco e a rolagem ----
   O palco cobre a janela, por cima do texto, e é transparente fora do desenho. Na tela empilhada o cavalo anda na
   faixa do pé da tela (opaca, por baixo do palco); na tela larga, à direita do texto. */
let PW = 1, PH = 1, topoPx = 60, FAIXA = 0;   // o palco e a altura do topo, em px de CSS; a faixa do pé, na tela empilhada
let ancoras = CENAS.map((_, i) => i);         // a rolagem em que cada cena está no lugar
let inicios = ancoras;                        // a rolagem em que começa a mudança para cada cena, quando há seções corridas antes dela
let GEO = { emp: false, chaoY: 1, alvo: 1, meioX: 1, largura: 1, teto: 0, fundo: 1 };
function medirCenas() {
  const y = scrollY, emp = empilhada();
  // a cena está no lugar quando a seção chega ao topo; se ela é mais alta que a janela, quando o fim dela chega ao pé
  ancoras = secoes.map((s) => { const r = s.getBoundingClientRect(); return Math.max(0, r.top + y, r.bottom + y - innerHeight); });
  // a cena do salto é mais alta que a janela e o texto dela fica preso: o salto acontece enquanto ela passa
  inicios = secoes.map((s, i) => (CENAS[i].alto ? s.getBoundingClientRect().top + y : ancoras[i] - 0.95 * innerHeight));
  FAIXA = emp && veu ? veu.offsetHeight : 0;
  // o chão, o tamanho do cavalo (do chão à orelha) e o espaço em volta dele
  GEO = emp
    ? { emp, chaoY: PH - Math.max(40, Math.round(FAIXA * 0.16)), alvo: FAIXA * 0.78, meioX: PW / 2, largura: PW * 0.92, teto: PH - FAIXA + 8, fundo: PH - 6 }
    : { emp, chaoY: Math.round(PH * 0.7), alvo: PH * 0.33, meioX: PW * 0.745, largura: PW * 0.45, teto: topoPx + 12, fundo: PH - 12 };
  GEO.s = Math.min(GEO.alvo / ALTURA, GEO.largura / CENAS[0].larg);
  CENAS.forEach((c, i) => {
    let teto = GEO.teto;
    // no salto o conjunto sobe acima da faixa: até logo abaixo do texto da cena, medido com ela no lugar
    if (c.alto && emp) {
      const texto = secoes[i].querySelector('.cena__texto'), preso = parseFloat(getComputedStyle(texto).top) || 0, pe = parseFloat(getComputedStyle(secoes[i]).paddingBottom) || 0;
      teto = Math.max(topoPx + 8, Math.min(preso + texto.offsetHeight, innerHeight - pe) + 14);
    }
    c.s = Math.min(GEO.s, GEO.largura / c.larg, (GEO.chaoY - teto) / c.acima, c.abaixo > 1 ? (GEO.fundo - GEO.chaoY) / c.abaixo : 1e9);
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
  return { i, k: limite((u - i - 0.12) / 0.76) };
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
/* o rodapé, quando chega, empurra o palco e a faixa para cima: o cavalo sai da tela com o fim da página */
let empurrado = 0;
function empurrar() {
  const d = Math.min(0, Math.round(rodape.getBoundingClientRect().top - innerHeight));
  if (d === empurrado) return;
  empurrado = d; const t = d ? `translate3d(0,${d}px,0)` : '';
  palco.style.transform = t; if (veu) veu.style.transform = t;
}

/* ---- giro com o ponteiro: de leve, só onde há ponteiro ---- */
const giro = { alvoX: 0, alvoY: 0, x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  giro.alvoX = (e.clientX / innerWidth - 0.5) * 2; giro.alvoY = (e.clientY / innerHeight - 0.5) * 2;
}, { passive: true });

/* ---- câmara: tudo o que o desenho precisa saber de um instante ---- */
function vista(j) {
  const C = CENAS[j], s = C.s;
  // o chão fica sempre na mesma linha da tela; o meio do conjunto, no meio do espaço dele
  return { C, F: s * C.D, cx: GEO.meioX - C.dx * s, cy: GEO.chaoY + C.gy * s };
}
function camara(c, t) {
  const A = vista(c.i), B = vista(c.i + 1), k = suave(c.k), geo = (a, b) => a * Math.pow(b / a, k);
  const medida = mistura(A.C.medida || 0, B.C.medida || 0, k), apoio = mistura(A.C.apoio || 0, B.C.apoio || 0, k);
  const D = geo(A.C.D, B.C.D), s = geo(A.F, B.F) / D;
  const solto = 1 - 0.8 * medida;   // na cena de medida a vista quase não gira com o ponteiro
  const R = giroDaVista((mistura(A.C.guinada, B.C.guinada, k) + giro.x * 5 * solto) * grau, (mistura(A.C.arfagem, B.C.arfagem, k) + giro.y * 2 * solto) * grau);
  return {
    R, alvo: A.C.alvo.map((v, q) => mistura(v, B.C.alvo[q], k)), D, s, cx: mistura(A.cx, B.cx, k), cy: mistura(A.cy, B.cy, k),
    perto: Math.max(6, D - 460), longe: D + 760, emp: GEO.emp,
    // cotas e apoios só aparecem com a cena quase no lugar
    cotas: suave(limite((medida - 0.86) / 0.14)), apoio: suave(limite((apoio - 0.55) / 0.45)), foco: foco(),
  };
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
  const p = {};
  for (const n in A.pose) p[n] = mistura(A.pose[n], B.pose[n], k);
  // antes de ser medido ele marcha inteiro até a cena chegar, e só então para
  if (B.pose.passo < A.pose.passo && !(B.pose.salto > A.pose.salto)) p.passo = A.pose.passo * (1 - sv(0.5, 0.92));
  // o salto: ele para, recolhe, impulsiona e sai do chão; as asas aparecem no impulso e abrem no ar
  if (B.pose.salto > A.pose.salto) {
    p.passo = A.pose.passo * (1 - sv(0, 0.16)); p.cascos = A.pose.cascos * (1 - sv(0.08, 0.24)); p.salto = limite((c.k - 0.16) / 0.7);
    p.asaLuz = sv(0.5, 0.64); p.ergue = sv(0.5, 0.8); p.asa = sv(0.62, 0.96); p.forca = B.pose.forca * sv(0.86, 1);
  }
  const f = foco();
  if (estatico) { fasePassada = faseDoQuadro(f > 0.5 ? passada.k : QUADRO_TRIPLICE); return { ...p, fase: fasePassada, batida: 0.9, tempo: 1.26 }; }
  const dt = tAntes == null ? 0 : limite(t - tAntes, 0, 0.1); tAntes = t;
  const y = scrollY, rolado = Math.abs(y - yAntes); yAntes = y;
  saldo = Math.min(TETO, saldo + rolado / pxPorPassada());
  const paga = Math.min(saldo, Math.min(RITMO, saldo * 8 + 0.25) * dt); saldo -= paga;
  let d = paga * (1 - f);
  if (f > 0) {
    if (passada.pausa) { let e = faseDoQuadro(passada.k) - fasePassada; e -= Math.round(e); d += e * Math.min(1, dt * 6) * f; }
    else d += dt / 6 * f;
  }
  fasePassada = (((fasePassada + d) % 1) + 1) % 1; andado += d * MARCHA.avanco * (p.passo ?? 1);
  return { ...p, fase: fasePassada, batida: t * 2.1, tempo: t };
}

/* ---- os traços: a linha de terra, os apoios no chão e as cotas da morfologia ---- */
const TINTA = 'rgba(242,237,228,', OURO = 'rgba(230,200,122,';
let brilho = 0, tBrilho = null;
function tracos(cam, t, p) {
  const d = telaT.width / PW;
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, PW, PH);
  if (cam.apoio >= 0.01) desenharApoios(cam, t, p);
  if (cam.cotas >= 0.01) desenharCotas(cam);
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
  const ar = luzes * cam.foco * brilho;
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
  const c = ctxPauta; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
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
uniform vec3 uFundo, uTraco, uOuro, uChamp, uLuz; uniform float uEsp, uVolume;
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
  gl_FragColor = vec4(mix(base, mix(uTraco, uChamp, vOuro), t), 1.0);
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
  const malha = programa(VERT_MALHA, (deriv ? '#extension GL_OES_standard_derivatives : enable\n#define DERIV\n' : '') + FRAG_MALHA, ['aV', 'aN', 'aOuro', 'aFora'], ['uFundo', 'uTraco', 'uOuro', 'uChamp', 'uLuz', 'uEsp', 'uVolume']);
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
  const cam = camara(c, t);
  if (G) {
    const { gl, malha, fio, B } = G, A = gl.ARRAY_BUFFER;
    const proj = (u) => { gl.uniformMatrix3fv(u.uR, false, cam.R); gl.uniform3fv(u.uAlvo, cam.alvo); gl.uniform2f(u.uCentro, cam.cx, cam.cy); gl.uniform2f(u.uRes, PW, PH); gl.uniform2f(u.uNF, cam.perto, cam.longe); gl.uniform1f(u.uS, cam.s); gl.uniform1f(u.uD, cam.D); };
    const atr = (l, b, n, dados) => { gl.bindBuffer(A, b); if (dados && comPose) gl.bufferSubData(A, 0, dados); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); };
    gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // 1. o corpo, opaco, com o contorno
    gl.useProgram(malha.p); gl.disable(gl.BLEND);
    atr(0, B.V, 3, E.V); atr(1, B.N, 3, E.VN); atr(2, B.ouro, 1, E.vOuro); atr(3, B.fora, 1);
    proj(malha.U); gl.uniform1f(malha.U.uEsp, 2 * 1.05 * dpr); gl.uniform1f(malha.U.uVolume, 0.04);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.tri); gl.drawElements(gl.TRIANGLES, E.malha.idx.length, gl.UNSIGNED_SHORT, 0);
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
