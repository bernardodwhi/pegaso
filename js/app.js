/* Pégaso: a página. Um palco, um só cavalo, sempre na tela, que marcha quando a página rola.
   A rolagem conduz a passada: rolar faz marchar, parar detém o cavalo no quadro em que está. Ele anda sobre uma
   linha de terra única; cada casco em apoio acende e o casco no ar apaga; com três no chão, um triângulo de luz
   liga os três. Na seção da passada o ciclo desacelera e para num tríplice apoio, e pode ser lido quadro a quadro.
   Depois ele para de perfil, sem ouro no corpo, com as cotas do molde; no Olimpo as asas aparecem recolhidas e só
   abrem no fecho, quando ele empina.
   Em tela larga o palco ocupa a janela, atrás do texto, com o cavalo ao lado dele. Em tela alta ou estreita o palco
   é a faixa de cima, opaca: alta nas cenas, baixa nas seções corridas, e o texto corre por baixo.
   Com WebGL, os pontos são desenhados pela placa; sem ele, o mesmo desenho sai parado em Canvas 2D. */
import { criar, posar, rotacao, apoios, MARCHA, LUZ, CENTRO, DISTANCIA, PERTO } from './nucleo.js';
import { desenhar } from './desenho2d.js';

const grau = Math.PI / 180;
const limite = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const suave = (t) => t * t * (3 - 2 * t);
const mistura = (a, b, t) => a + (b - a) * t;

const palco = document.getElementById('palco'), telaP = document.getElementById('pontos'), telaT = document.getElementById('tracos');
const ctx = telaT.getContext('2d');
const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
const empilhada = () => innerWidth / innerHeight < 1.15;   // a mesma medida está em styles.css (23/20)
const FOLGA = 18;   // do pé do palco ao começo do texto, na tela empilhada (igual em styles.css)

/* ---- as cenas ----
   guinada e arfagem em graus; alvo: para onde a câmera olha; D: distância da câmera ao alvo, em cm.
   apoio: 1 desenha a linha de terra e acende os cascos em apoio. pauta: 1 na cena em que a passada é lida quadro a
   quadro. medida: 1 na cena das cotas. grupo: cenas do mesmo grupo mostram o cavalo do mesmo tamanho. */
const ANDA = { passo: 1, empina: 0, asa: 0, ergue: 0, forca: 0, asaLuz: 0, cascos: 1 };
const chao = { guinada: 80, arfagem: 8, alvo: [0, 84, 2], D: DISTANCIA, pose: ANDA, apoio: 1, vaivem: 0 };
const DEF = {
  heroi: { ...chao, vaivem: 2.2 },
  passada: { ...chao, guinada: 77, arfagem: 11, pauta: 1 },
  medida: { guinada: 90, arfagem: 0, alvo: [0, 96, 6], D: 2400, pose: { ...ANDA, passo: 0, cascos: 0 }, medida: 1, vaivem: 0 },
  // no Olimpo ele segue em marcha, com as asas recolhidas; elas só abrem no fecho
  olimpo: { ...chao, guinada: 74, arfagem: 9, alvo: [0, 92, 0], pose: { ...ANDA, asaLuz: 0.8, ergue: 0.45 }, vaivem: 3 },
  fecho: { guinada: 100, arfagem: 5, alvo: CENTRO, D: DISTANCIA, pose: { passo: 0, empina: 1, asa: 1, ergue: 1, forca: 1.2, asaLuz: 1, cascos: 0 }, vaivem: 2.2 },
};
const secoes = [...document.querySelectorAll('[data-cena]')];
const CENAS = secoes.map((s) => ({ nome: s.dataset.cena, ...DEF[s.dataset.cena] }));
const zonas = [...document.querySelectorAll('.zona')], entres = [...document.querySelectorAll('.entre')], topo = document.querySelector('.topo'), veu = document.getElementById('veu');
for (const c of CENAS) c.zona = zonas.indexOf(secoes[CENAS.indexOf(c)].closest('.zona'));

const E = criar(innerWidth < 900 ? { nCorpo: 15000, nAsa: 6000, nCrina: 1500, nTopete: 180, nCauda: 1500 } : { nCorpo: 27000, nAsa: 10000, nCrina: 2600, nTopete: 260, nCauda: 2600 });

/* mede o conjunto em cada cena: a caixa que o contém ao longo da passada, da batida de asa e do vaivém, já com a
   perspectiva. É ela que garante que nada sai do palco. aperto: quanto a escala cede quando o dedo gira o conjunto. */
for (const c of CENAS) {
  const cx = [1e9, -1e9, 1e9, -1e9], cg = [1e9, -1e9, 1e9, -1e9], v = c.vaivem;
  const vistas = (v ? [-v - 13, -v, 0, v, v + 13] : [-13, 0, 13]).map((d) => ({ R: rotacao((c.guinada + d) * grau, c.arfagem * grau), perto: Math.abs(d) <= v }));
  for (const fase of c.pose.passo ? [0, 0.25, 0.5, 0.75] : [0]) for (const batida of c.pose.forca ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0]) {
    posar(E, { fase, batida, tempo: 1.3, ...c.pose });
    for (const { R, perto } of vistas) for (let i = 0; i < E.N; i += 3) {
      if (E.luz[i] === 0) continue;   // pontos apagados nesta cena (as asas, antes do Olimpo) não contam
      const o = i * 3, x = E.pos[o] - c.alvo[0], y = E.pos[o + 1] - c.alvo[1], z = E.pos[o + 2] - c.alvo[2];
      const vz = R[2] * x + R[5] * y + R[8] * z, k = c.D / (c.D - vz);
      const vx = (R[0] * x + R[3] * y + R[6] * z) * k, vy = (R[1] * x + R[4] * y + R[7] * z) * k;
      for (const b of perto ? [cx, cg] : [cg]) { if (vx < b[0]) b[0] = vx; if (vx > b[1]) b[1] = vx; if (vy < b[2]) b[2] = vy; if (vy > b[3]) b[3] = vy; }
    }
  }
  // na cena de medida a caixa é a das cotas, com margem para as linhas e os números
  if (c.medida) { cx[0] -= 26; cx[1] += 26; cx[2] -= 30; cx[3] += 14; }
  c.larg = (cx[1] - cx[0]) * 1.05; c.alt = (cx[3] - cx[2]) * 1.04; c.dx = (cx[0] + cx[1]) / 2; c.dy = (cx[2] + cx[3]) / 2;
  c.aperto = Math.min(1, (cx[1] - cx[0]) / (cg[1] - cg[0]), (cx[3] - cx[2]) / (cg[3] - cg[2]));
}

/* os trechos de tríplice apoio dentro de uma passada, tirados da própria animação */
const TRIPLICES = [];
{ const n = 2000; let ini = -1; for (let k = 0; k <= n; k++) { const tres = k < n && apoios((k + 0.5) / n) === 3; if (tres && ini < 0) ini = k; if (!tres && ini >= 0) { TRIPLICES.push([ini / n, k / n]); ini = -1; } } }

/* ---- a passada em quadros ----
   A passada é dividida em 24 quadros de mesma duração. O desvio põe um quadro dentro de cada tríplice apoio, também
   nos dois mais curtos. Na cena da passada, em pausa, o cavalo fica no quadro k; em movimento, a passada corre devagar. */
const N_QUADROS = 24, DESVIO = 0.12, QUADRO_TRIPLICE = 6;
const faseDoQuadro = (k) => (((k % N_QUADROS) + N_QUADROS) % N_QUADROS + DESVIO) / N_QUADROS;
const quadroDaFase = (f) => ((Math.round(f * N_QUADROS - DESVIO) % N_QUADROS) + N_QUADROS) % N_QUADROS;
const passada = { pausa: true, k: QUADRO_TRIPLICE };
let estatico = false;   // sem WebGL ou com movimento reduzido: a página só desenha quadros parados

/* ---- o palco e a rolagem ---- */
let PW = 1, PH = 1, topoPx = 60;   // o palco, em px de CSS, e a altura do topo
let ancoras = CENAS.map((_, i) => i);   // a rolagem em que cada cena está no lugar
let CURTA = 1, PE = 1;             // a faixa baixa das seções corridas e o pé visível do palco agora, em px
/* caixa do cavalo, em frações do palco: [esquerda, topo, direita, base]. Na cena da passada sobra o pé para a pauta. */
function caixa(c, emp) {
  if (emp) return [0.03, (topoPx - 4) / PH, 0.97, c.pauta ? caixaPauta(emp)[1] - Math.max(0.05, 26 / PH) : c.apoio ? 1 - 34 / PH : 1 - 10 / PH];
  return c.pauta ? [0.47, 0.13, 0.99, 0.79] : c.apoio ? [0.47, 0.13, 0.99, 0.9] : c.medida ? [0.45, 0.14, 0.98, 0.92] : [0.47, 0.10, 0.99, 0.94];
}
/* a pauta tem altura mínima em px, para as quatro linhas não se encostarem nos palcos baixos */
const caixaPauta = (emp) => (emp ? [0.05, 0.972 - Math.max(0.104, 74 / PH), 0.95, 0.972] : [0.5, 0.85, 0.96, 0.955]);
function medirCenas() {
  const y = scrollY, emp = empilhada();
  // empilhada: a cena está no lugar quando o seu texto encosta no pé do palco; larga: quando a seção chega ao topo
  ancoras = secoes.map((s) => (emp ? Math.max(0, s.querySelector('.cena__texto').getBoundingClientRect().top + y - (PH + FOLGA)) : s.getBoundingClientRect().top + y));
  const grupos = {};
  for (const c of CENAS) {
    const b = caixa(c, emp); c.sCabe = Math.min((b[2] - b[0]) * PW / c.larg, (b[3] - b[1]) * PH / c.alt) * (emp ? 1 : 0.94);
    if (c.grupo) grupos[c.grupo] = Math.min(grupos[c.grupo] ?? 1e9, c.sCabe);
  }
  for (const c of CENAS) c.s = c.grupo ? Math.min(c.sCabe, grupos[c.grupo] * 1.12) : c.sCabe;
}
function progresso() {
  const y = scrollY, n = ancoras.length;
  let u = 0;
  for (let i = 0; i < n - 1; i++) {
    // entre cenas de zonas diferentes há seções corridas: a mudança acontece só na chegada, numa janela de rolagem
    if (CENAS[i].zona !== CENAS[i + 1].zona) u += limite((y - (ancoras[i + 1] - 0.95 * innerHeight)) / (0.95 * innerHeight));
    else u += limite((y - ancoras[i]) / Math.max(1, ancoras[i + 1] - ancoras[i]));
  }
  return u;
}
function cenaAtual(u) {
  const i = Math.min(CENAS.length - 2, Math.floor(u));
  return { i, k: limite((u - i - 0.12) / 0.76), emp: empilhada() };
}
/* Na tela empilhada o palco é uma faixa: alta nas cenas, baixa nas seções corridas. O pé da faixa sobe com o topo
   da seção corrida que chega e volta a descer quando a cena seguinte se aproxima; o cavalo encolhe e cresce com ela. */
function faixa() {
  let pe = PH;
  if (empilhada()) for (const e of entres) {
    const r = e.getBoundingClientRect();
    if (r.top >= PH) continue;
    // depois da seção corrida vem uma cena: a faixa cresce enquanto o texto dela sobe do pé da janela até o pé do palco
    const depois = e.nextElementSibling && e.nextElementSibling.querySelector('.cena__texto');
    const q = depois ? depois.getBoundingClientRect().top : 1e9, chega = limite((q - PH - FOLGA) / Math.max(1, innerHeight - PH - FOLGA));
    pe = Math.min(pe, Math.max(Math.max(CURTA, r.top), PH - (PH - CURTA) * chega));
  }
  if (pe !== PE) {
    PE = pe; palco.style.clipPath = pe < PH ? `inset(0 0 ${PH - pe}px 0)` : '';
    if (veu) veu.style.transform = `translate3d(0,${pe - 1}px,0)`;
  }
}
/* quanto a cena da passada está no lugar, de 0 a 1: é nela que o ciclo desacelera, para e mostra a pauta */
const iPassada = CENAS.findIndex((c) => c.pauta);
function foco() { return iPassada < 0 ? 0 : suave(limite(1.5 - Math.abs(scrollY - ancoras[iPassada]) / (0.2 * innerHeight))); }

/* ---- giro com o ponteiro e com o arrasto do dedo ---- */
const giro = { alvoX: 0, alvoY: 0, x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  giro.alvoX = (e.clientX / innerWidth - 0.5) * 2; giro.alvoY = (e.clientY / innerHeight - 0.5) * 2;
}, { passive: true });
let toque = null;
addEventListener('touchstart', (e) => { toque = e.touches[0].clientY < PE ? { x: e.touches[0].clientX, base: giro.alvoX } : null; }, { passive: true });
addEventListener('touchmove', (e) => { if (toque) giro.alvoX = limite(toque.base + (e.touches[0].clientX - toque.x) / innerWidth * 2.4, -1, 1); }, { passive: true });
addEventListener('touchend', () => { if (toque) giro.alvoX *= 0.4; toque = null; }, { passive: true });

/* ---- câmara: tudo o que o desenho precisa saber de um instante ---- */
function vista(j, emp) {
  const C = CENAS[j], b = caixa(C, emp);
  // na faixa baixa o cavalo cabe na altura que sobra; os cascos assentam no pé da caixa
  const base = emp ? Math.min(b[3] * PH, PE - (C.apoio ? 34 : 10)) : b[3] * PH;
  const s = emp ? Math.min(C.s, (base - b[1] * PH) / C.alt) : C.s;
  const meioX = (b[0] + b[2]) / 2 * PW, meioY = (b[1] + b[3]) / 2 * PH;
  return { C, F: s * C.D, cx: meioX - C.dx * s, cy: emp || C.apoio ? base + (C.dy - C.alt / 2) * s : meioY + C.dy * s };
}
function camara(c, t) {
  const A = vista(c.i, c.emp), B = vista(c.i + 1, c.emp), k = suave(c.k), geo = (a, b) => a * Math.pow(b / a, k);
  const medida = mistura(A.C.medida || 0, B.C.medida || 0, k), apoio = mistura(A.C.apoio || 0, B.C.apoio || 0, k), pauta = foco();
  const D = geo(A.C.D, B.C.D);
  let s = geo(A.F, B.F) / D;
  if (c.emp) s *= mistura(1, mistura(A.C.aperto, B.C.aperto, k), Math.min(1, Math.abs(giro.x)));
  const vaivem = estatico ? 0 : Math.sin(t * 0.62) * mistura(A.C.vaivem, B.C.vaivem, k);
  const solto = 1 - 0.7 * Math.max(medida, apoio * 0.5);   // nas cenas de medida a vista gira menos com o ponteiro
  const R = rotacao((mistura(A.C.guinada, B.C.guinada, k) + vaivem + giro.x * 13 * solto) * grau, (mistura(A.C.arfagem, B.C.arfagem, k) + giro.y * 4 * solto) * grau);
  return {
    R, alvo: A.C.alvo.map((v, q) => mistura(v, B.C.alvo[q], k)), D, s, cx: mistura(A.cx, B.cx, k), cy: mistura(A.cy, B.cy, k), apaga: 1,
    perto: Math.max(6, D - 460), longe: D + 760, maxPonto: 9,
    // o ouro sai do corpo quando ele é medido e volta depois; cotas e apoios só aparecem com a cena quase no lugar
    neutro: medida, cotas: suave(limite((medida - 0.86) / 0.14)), apoio: suave(limite((apoio - 0.55) / 0.45)),
    pauta: suave(limite((pauta - 0.6) / 0.4)) * (c.emp ? suave(limite((PE - CURTA) / Math.max(1, PH - CURTA) * 2 - 1)) : 1), emp: c.emp,
  };
}
/* A rolagem conduz a passada: cada trecho rolado avança o ciclo, para cima ou para baixo, e sem rolar ele fica no
   quadro em que está. Na cena da passada a rolagem perde força e o ciclo assenta no quadro escolhido, que de início
   é um tríplice apoio; com «ver em movimento», ali ele corre sozinho, devagar. andado: o chão percorrido, em cm. */
let fasePassada = faseDoQuadro(QUADRO_TRIPLICE), tAntes = null, yAntes = scrollY, saldo = 0, andado = 0;
const pxPorPassada = () => limite(innerHeight * 0.45, 240, 760);
function pose(c, t) {
  const A = CENAS[c.i], B = CENAS[c.i + 1], k = suave(c.k), sv = (a, b) => suave(limite((c.k - a) / (b - a)));
  const p = {};
  for (const n in A.pose) p[n] = mistura(A.pose[n], B.pose[n], k);
  if (B.pose.asa > A.pose.asa) { p.ergue = mistura(A.pose.ergue, B.pose.ergue, sv(0.1, 0.6)); p.asa = mistura(A.pose.asa, B.pose.asa, sv(0.35, 1)); p.forca = B.pose.forca * sv(0.5, 1); p.asaLuz = mistura(A.pose.asaLuz, B.pose.asaLuz, sv(0.08, 0.4)); }
  if (B.pose.empina > A.pose.empina) { p.passo = A.pose.passo * (1 - sv(0, 0.36)); p.empina = sv(0.3, 1); p.cascos = A.pose.cascos * (1 - sv(0, 0.3)); }
  const f = foco();
  if (estatico) { fasePassada = faseDoQuadro(f > 0.5 ? passada.k : QUADRO_TRIPLICE); return { ...p, fase: fasePassada, batida: 0.9, tempo: 1.3 }; }
  const dt = tAntes == null ? 0 : limite(t - tAntes, 0, 0.1); tAntes = t;
  const y = scrollY, rolado = Math.abs(y - yAntes); yAntes = y;
  // o que foi rolado vira passada a pagar; ela é paga em poucos quadros, com um resto de inércia, e nunca se perde
  // por quadro lento. Um salto de âncora não vira uma corrida: o saldo tem teto.
  saldo = Math.min(1.5, saldo + rolado / pxPorPassada());
  const paga = saldo * (1 - Math.exp(-dt * 11)); saldo = saldo - paga < 1e-4 ? 0 : saldo - paga;
  let d = paga * (1 - f);
  if (f > 0) {
    if (passada.pausa) { let e = faseDoQuadro(passada.k) - fasePassada; e -= Math.round(e); d += e * Math.min(1, dt * 6) * f; }
    else d += dt / 7.5 * f;
  }
  fasePassada = (((fasePassada + d) % 1) + 1) % 1; andado += d * MARCHA.avanco * (p.passo ?? 1);
  p.empina *= 0.975 + 0.025 * Math.sin(t * 1.3);   // empinado, ele respira
  return { ...p, fase: fasePassada, batida: t * 2.35, tempo: t };
}

/* ---- os traços: apoios no chão, a pauta da passada e as cotas da morfologia ---- */
const TINTA = 'rgba(242,237,228,', OURO = 'rgba(230,200,122,';
let tracosVazio = true, brilho = 0, tBrilho = null; telaT.style.visibility = 'hidden';
function tracos(cam, t, faseAgora) {
  if (cam.cotas < 0.01 && cam.apoio < 0.01) {
    if (!tracosVazio) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, telaT.width, telaT.height); telaT.style.visibility = 'hidden'; tracosVazio = true; }
    return;
  }
  if (telaT.style.visibility !== 'visible') telaT.style.visibility = 'visible';
  tracosVazio = false;
  const d = telaT.width / PW;
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, PW, PH);
  if (cam.apoio >= 0.01) desenharApoios(cam, t, faseAgora);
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
function desenharApoios(cam, t, faseAgora) {
  const a = cam.apoio;
  // 1. a linha de terra: uma só, por baixo do cavalo, com marcas a cada 50 cm que passam para trás quando ele anda
  {
    const xe = cam.emp ? 0 : PW * 0.43, g = ctx.createLinearGradient(xe, 0, PW, 0);
    g.addColorStop(0, TINTA + '0)'); g.addColorStop(0.1, TINTA + 0.5 * a + ')'); g.addColorStop(0.9, TINTA + 0.5 * a + ')'); g.addColorStop(1, TINTA + '0)');
    ctx.save(); ctx.beginPath(); ctx.rect(xe, 0, PW - xe, PH); ctx.clip();
    ctx.strokeStyle = g; ctx.lineWidth = 1; ctx.beginPath();
    const p0 = ponto(cam, 0, 0, -900), p1 = ponto(cam, 0, 0, 900); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
    const resto = ((andado % 50) + 50) % 50;
    for (let z = -900 - resto; z <= 900; z += 50) { const q0 = ponto(cam, -9, 0, z), q1 = ponto(cam, 9, 0, z); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); }
    ctx.stroke(); ctx.restore();
  }
  // 2. os cascos em apoio acendem no chão; entre dois, uma linha; entre três, um triângulo de luz
  const noChao = CASCOS.filter(([m]) => E.voo[m] === 0).map(([m, lado]) => ponto(cam, lado, 0, E.sola[m * 2] - 96));
  const tres = noChao.length === 3;
  if (estatico || tBrilho == null) brilho = tres ? 1 : 0;
  else { const dt = limite(t - tBrilho, 0, 0.1); brilho += ((tres ? 1 : 0) - brilho) * Math.min(1, dt * (tres ? 26 : 9)); }
  tBrilho = t;
  const achata = Math.max(0.12, Math.abs(cam.R[5])), raio = 5.6 * cam.s;   // o anel é um círculo no chão, visto de cima em ângulo
  if (noChao.length >= 2) {
    ctx.beginPath(); noChao.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
    if (tres) { ctx.fillStyle = OURO + 0.24 * a * brilho + ')'; ctx.fill(); }
    ctx.strokeStyle = (tres ? OURO + 0.95 * a * Math.max(0.35, brilho) : TINTA + 0.4 * a) + ')'; ctx.lineWidth = tres ? 1.6 : 1; ctx.stroke();
  }
  for (const p of noChao) {
    const luz = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], raio * 3.4);
    luz.addColorStop(0, OURO + 0.5 * a + ')'); luz.addColorStop(0.35, OURO + 0.16 * a + ')'); luz.addColorStop(1, OURO + '0)');
    ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(1, Math.max(0.3, achata * 1.6)); ctx.translate(-p[0], -p[1]);
    ctx.fillStyle = luz; ctx.beginPath(); ctx.arc(p[0], p[1], raio * 3.4, 0, 6.2832); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(p[0], p[1], raio, raio * achata, 0, 0, 6.2832);
    ctx.strokeStyle = OURO + 0.95 * a + ')'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // 3. a pauta: uma passada em 24 quadros, uma linha por casco; cheio = casco no chão; faixas de ouro = três cascos
  const ap = a * cam.pauta;
  if (ap < 0.01) return;
  const b = caixaPauta(cam.emp), x0 = b[0] * PW, x1 = b[2] * PW, y0 = b[1] * PH, y1 = b[3] * PH;
  const letra = cam.emp ? limite(PW * 0.015, 9.5, 14) : limite(PW * 0.0125, 9.5, 12), sig = letra * 7.4, px0 = x0 + sig, larg = x1 - px0, py0 = y0 + 12, passo = (y1 - py0) / 4;
  const agora = quadroDaFase(faseAgora);
  for (const [f0, f1] of TRIPLICES) { ctx.fillStyle = OURO + 0.18 * ap + ')'; ctx.fillRect(px0 + f0 * larg, py0 - 2, (f1 - f0) * larg, y1 - py0 + 2); ctx.fillStyle = OURO + 0.9 * ap + ')'; ctx.fillRect(px0 + f0 * larg, py0 - 2, (f1 - f0) * larg, 1.5); }
  // a régua dos quadros, com o quadro da vez em destaque
  for (let q = 0; q < N_QUADROS; q++) { const x = px0 + faseDoQuadro(q) * larg, vez = q === agora; ctx.fillStyle = (vez ? OURO + ap : TINTA + 0.34 * ap) + ')'; ctx.fillRect(x - (vez ? 1 : 0.5), y0 - (vez ? 1 : 0), vez ? 2 : 1, vez ? 8 : 5); }
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = `500 ${letra}px Inter, system-ui, sans-serif`;
  CASCOS.forEach(([m, , nome, ini, dur], q) => {
    const y = py0 + passo * (q + 0.5), fim = ini + dur;
    ctx.fillStyle = TINTA + 0.66 * ap + ')'; espacado(nome, x0, y, letra * 0.1);
    ctx.fillStyle = TINTA + 0.13 * ap + ')'; ctx.fillRect(px0, y - 0.5, larg, 1);
    ctx.fillStyle = TINTA + 0.62 * ap + ')';
    ctx.fillRect(px0 + ini * larg, y - 2, (Math.min(1, fim) - ini) * larg, 4);
    if (fim > 1) ctx.fillRect(px0, y - 2, (fim - 1) * larg, 4);
    if (E.voo[m] === 0) { ctx.fillStyle = OURO + ap + ')'; ctx.beginPath(); ctx.arc(px0 + faseAgora * larg, y, 3.4, 0, 6.2832); ctx.fill(); }
  });
  ctx.fillStyle = OURO + 0.9 * ap + ')'; ctx.fillRect(px0 + faseAgora * larg - 0.5, py0 - 4, 1, y1 - py0 + 4);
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

/* ---- WebGL ---- */
const PROJ = `
uniform mat3 uR; uniform vec3 uAlvo; uniform vec2 uCentro, uRes, uNF; uniform float uS, uD;
// posição na vista (z cresce para a câmera) -> recorte homogêneo; recuo aproxima o ponto da câmera na profundidade
vec4 projeta(vec3 v, float recuo) {
  float w = uD - v.z, wp = max(w - recuo, uNF.x * 0.5);
  float a = (uNF.y + uNF.x) / (uNF.y - uNF.x), b = -2.0 * uNF.y * uNF.x / (uNF.y - uNF.x);
  vec2 c0 = vec2(uCentro.x / uRes.x * 2.0 - 1.0, 1.0 - uCentro.y / uRes.y * 2.0);
  return vec4(c0 * w + v.xy * (uS * uD * 2.0) / uRes, (a + b / wp) * w, w);
}`;
const VERT = `
attribute vec3 aPos, aNor; attribute float aTam, aTipo, aLuz;
uniform vec3 uLuz; uniform vec2 uPerto; uniform float uApaga, uDpr, uMaxP, uNeutro;
${PROJ}
varying vec3 vCor; varying float vA;
const vec3 BRONZE = vec3(0.549, 0.416, 0.184), OURO = vec3(0.788, 0.635, 0.153), CHAMP = vec3(0.902, 0.784, 0.478), OSSO = vec3(0.80, 0.785, 0.75);
void main() {
  vec3 v = uR * (aPos - uAlvo); vec3 n = uR * aNor; float w = uD - v.z;
  if (aTipo > 0.5 && n.z < 0.0) n = -n;
  float frente = aTipo > 0.5 ? 1.0 : smoothstep(-0.30, 0.10, n.z);
  float chave = max(0.0, dot(n, uLuz)), borda = pow(1.0 - min(1.0, abs(n.z)), 2.0);
  float I = (0.15 + 0.86 * chave + 0.48 * borda) * frente;
  vA = min(1.0, I * aLuz) * clamp(0.78 + v.z / 420.0, 0.45, 1.1) * smoothstep(uPerto.x, uPerto.y, w) * uApaga * 0.9;
  vec3 c = mix(BRONZE, OURO, min(1.0, chave * 1.2)); vCor = mix(c, CHAMP, min(1.0, borda * 0.9 + chave * chave * 0.3));
  vCor = mix(vCor, OSSO * (0.55 + 0.45 * min(1.0, chave + borda * 0.6)), uNeutro); vA *= 1.0 - 0.3 * uNeutro;
  if (w < uPerto.x) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
  gl_Position = projeta(v, 7.0);
  gl_PointSize = min(uMaxP, max(1.2, aTam * uS * 1.15 * (uD / w) * (0.85 + 0.5 * borda) * 1.3)) * uDpr;
}`;
const FRAG = `
precision mediump float; varying vec3 vCor; varying float vA;
void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vCor, vA * smoothstep(0.5, 0.18, d)); }`;

/* a malha do corpo, desenhada só na profundidade: esconde o que passa por trás do animal */
const VERT_MALHA = `
attribute vec3 aV;
${PROJ}
void main() { gl_Position = projeta(uR * (aV - uAlvo), 0.0); }`;
const FRAG_MALHA = `void main() { gl_FragColor = vec4(0.0); }`;

const PROJ_U = ['uR', 'uAlvo', 'uCentro', 'uRes', 'uNF', 'uS', 'uD'];
function iniciarGL() {
  const gl = telaP.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const programa = (v, f, atributos) => {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
    atributos.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  };
  const pr = programa(VERT, FRAG, ['aPos', 'aNor', 'aLuz', 'aTam', 'aTipo']);
  const prMalha = programa(VERT_MALHA, FRAG_MALHA, ['aV']);
  // a malha usa o atributo 0 com o seu próprio buffer; os pontos, os atributos 0 a 4
  const bV = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bV); gl.bufferData(gl.ARRAY_BUFFER, E.V, gl.DYNAMIC_DRAW);
  const bI = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, E.malha.idx, gl.STATIC_DRAW);
  const UM = {}; gl.useProgram(prMalha);
  for (const n of PROJ_U) UM[n] = gl.getUniformLocation(prMalha, n);
  gl.useProgram(pr);
  const buf = {};
  const atr = (nome, dados, n, uso) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, dados, uso); buf[nome] = { b, n, l: gl.getAttribLocation(pr, nome) }; };
  atr('aPos', E.pos, 3, gl.DYNAMIC_DRAW); atr('aNor', E.nor, 3, gl.DYNAMIC_DRAW); atr('aLuz', E.luz, 1, gl.DYNAMIC_DRAW);
  atr('aTam', E.tam, 1, gl.STATIC_DRAW); atr('aTipo', E.tipo, 1, gl.STATIC_DRAW);
  const U = {}; for (const n of [...PROJ_U, 'uLuz', 'uPerto', 'uApaga', 'uDpr', 'uMaxP', 'uNeutro']) U[n] = gl.getUniformLocation(pr, n);
  gl.uniform3fv(U.uLuz, LUZ); gl.uniform2f(U.uPerto, PERTO[0], PERTO[1]);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.clearColor(11 / 255, 13 / 255, 16 / 255, 1);
  return { gl, buf, U, pr, prMalha, UM, bV, bI };
}


let G = null;
try { G = iniciarGL(); } catch (erro) { G = null; }
estatico = parado || !G;
const ctx2d = G ? null : telaP.getContext('2d');
let dpr = 1;
function medir() {
  dpr = Math.min(devicePixelRatio || 1, G ? 1.5 : 1);
  PW = Math.max(1, palco.clientWidth); PH = Math.max(1, palco.clientHeight);
  topoPx = topo ? topo.getBoundingClientRect().height : 60;
  const w = Math.round(PW * dpr), h = Math.round(PH * dpr);
  if (telaP.width !== w || telaP.height !== h) { telaP.width = w; telaP.height = h; }
  if (G) G.gl.viewport(0, 0, telaP.width, telaP.height);
  const dc = Math.min(devicePixelRatio || 1, 2), wc = Math.round(PW * dc), hc = Math.round(PH * dc);
  if (telaT.width !== wc || telaT.height !== hc) { telaT.width = wc; telaT.height = hc; tracosVazio = false; }
  CURTA = Math.round(PH * 0.5); document.documentElement.style.setProperty('--curta', CURTA + 'px');
  PE = -1; faixa(); medirCenas();
}

function quadro(t, comPose) {
  faixa();
  const c = cenaAtual(progresso());
  let p = null;
  if (comPose) { p = pose(c, t); posar(E, p); quadro.fase = p.fase % 1; }
  const cam = camara(c, t);
  const proj = (gl, u) => { gl.uniformMatrix3fv(u.uR, false, cam.R); gl.uniform3fv(u.uAlvo, cam.alvo); gl.uniform2f(u.uCentro, cam.cx, cam.cy); gl.uniform2f(u.uRes, PW, PH); gl.uniform2f(u.uNF, cam.perto, cam.longe); gl.uniform1f(u.uS, cam.s); gl.uniform1f(u.uD, cam.D); };
  if (G) {
    const { gl, buf, U, pr, prMalha, UM, bV, bI } = G;
    gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // 1. o corpo, só na profundidade
    gl.useProgram(prMalha); gl.disable(gl.BLEND); gl.colorMask(false, false, false, false);
    gl.bindBuffer(gl.ARRAY_BUFFER, bV); if (comPose) gl.bufferSubData(gl.ARRAY_BUFFER, 0, E.V);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    for (let k = 1; k < 5; k++) gl.disableVertexAttribArray(k);
    proj(gl, UM);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.drawElements(gl.TRIANGLES, E.malha.idx.length, gl.UNSIGNED_SHORT, 0);
    // 2. os pontos, somados, atrás da profundidade do corpo
    gl.useProgram(pr); gl.colorMask(true, true, true, true); gl.depthMask(false); gl.enable(gl.BLEND);
    for (const nome of ['aPos', 'aNor', 'aLuz', 'aTam', 'aTipo']) {
      const a = buf[nome]; gl.bindBuffer(gl.ARRAY_BUFFER, a.b);
      if (comPose && (nome === 'aPos' || nome === 'aNor' || nome === 'aLuz')) gl.bufferSubData(gl.ARRAY_BUFFER, 0, nome === 'aPos' ? E.pos : nome === 'aNor' ? E.nor : E.luz);
      gl.enableVertexAttribArray(a.l); gl.vertexAttribPointer(a.l, a.n, gl.FLOAT, false, 0, 0);
    }
    proj(gl, U); gl.uniform1f(U.uApaga, cam.apaga); gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uMaxP, cam.maxPonto); gl.uniform1f(U.uNeutro, cam.neutro);
    gl.drawArrays(gl.POINTS, 0, E.N);
  } else {
    ctx2d.setTransform(1, 0, 0, 1, 0, 0); ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.fillStyle = '#0B0D10'; ctx2d.fillRect(0, 0, telaP.width, telaP.height);
    cam.dpr = dpr; desenhar(ctx2d, E, cam);
  }
  tracos(cam, t, quadro.fase || 0);
  leitura(quadro.fase || 0);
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
  const refaz = () => { if (pedido) return; pedido = requestAnimationFrame(() => { pedido = 0; quadro(1.3, true); }); };
  addEventListener('scroll', refaz, { passive: true });
  addEventListener('resize', () => { medir(); refaz(); });
  redesenhar = refaz;
  refaz();
}
