/* Pégaso, estudo: o núcleo sem tela.
   Monta o corpo do Mangalarga Marchador (atlas.js), move o esqueleto e devolve, a cada instante, a malha do corpo
   (para o contorno) e os fios desenhados em linha: crina, topete, cauda e as penas das duas asas.
   Eixos do motor: x para o lado do animal, y para cima, z para a frente (cabeça). Centímetros. */
import { construir, dentroDoTronco, foraDoTronco, OSSO, N_OSSOS, LADO2, J, CRINA_S, TOPETE_S, CAUDA_S, pesoEixo } from './atlas.js';

export const TAU = Math.PI * 2;
const grau = Math.PI / 180;
const limite = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const suave = (t) => t * t * (3 - 2 * t);
const mistura = (a, b, t) => a + (b - a) * t;
const Z0 = 96;   // z do motor = x do Atlas − Z0

function sorteio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const catmull = (P, s) => {   // ponto na curva suave pelos pontos P, s de 0 a 1
  const m = P.length - 1, f = limite(s) * m, k = Math.min(Math.floor(f), m - 1), t = f - k, t2 = t * t, t3 = t2 * t;
  const a = P[Math.max(k - 1, 0)], b = P[k], c = P[k + 1], d = P[Math.min(k + 2, m)];
  return b.map((_, q) => .5 * ((2 * b[q]) + (-a[q] + c[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (-a[q] + 3 * b[q] - 3 * c[q] + d[q]) * t3));
};

/* ---- a asa, desenhada num plano (p para trás, q para cima) ----
   Braço em três ossos: ombro, cotovelo, punho, ponta. Fechada, ela deita ao longo do flanco;
   aberta, sobe em arco acima do dorso. As penas nascem ao longo do braço e abrem em leque. */
const BRACO_FECHADO = [[0, 0], [44, -12], [8, 4], [40, -6]];
const BRACO_ABERTO = [[0, 0], [22, 56], [-8, 126], [18, 184]];
const ESCALA_ASA = 0.45;   // a asa inteira, em relação ao corpo

function penasDaAsa() {
  const penas = [];
  // erguida e ainda fechada, as penas se alinham com o osso em que nascem
  const erguida = (osso, a) => (osso === 2 ? mistura(40, 72, a) : osso === 1 ? mistura(6, 32, a) : mistura(-24, 0, a));
  const poe = (osso, a, angAberta, angFechada, comp, larg, camada, curva, ordem, ponta) =>
    penas.push({ osso, a, angAberta: angAberta * grau, angFechada: angFechada * grau, angErguida: erguida(osso, a) * grau, comp, larg, camada, curva: curva * grau, ordem, ponta });
  // rêmiges primárias: na mão, do punho à ponta; as mais longas, de ponta afilada
  const P = [150, 168, 182, 190, 192, 186, 174, 158, 138, 116];
  P.forEach((c, i) => { const k = i / 9; poe(2, k, mistura(14, 80, Math.pow(k, 0.9)), mistura(-13, -9, k), c, 21 - 4 * k, 0, 5, 0.55 + 0.45 * k, 1); });
  // secundárias: no antebraço, do cotovelo ao punho
  for (let i = 0; i < 12; i++) { const k = i / 11; poe(1, k, mistura(-14, 10, k), mistura(-15, -10, k), mistura(112, 138, k), 25, 0, -7, 0.25 + 0.3 * k, 0.55); }
  // terciárias: no úmero, do ombro ao cotovelo
  for (let i = 0; i < 6; i++) { const k = i / 5; poe(0, k, mistura(-40, -17, k), mistura(-20, -15, k), mistura(64, 104, k), 26, 0, -9, 0.08 + 0.17 * k, 0.5); }
  // coberteiras maiores e médias: mais curtas, por cima das bases
  for (let i = 0; i < 22; i++) {
    const k = i / 21, noBraco = k * 2; const osso = noBraco < 1 ? 1 : 2, a = noBraco < 1 ? noBraco : noBraco - 1;
    const ang = osso === 1 ? mistura(-10, 12, a) : mistura(16, 74, Math.pow(a, 0.9));
    poe(osso, a, ang, -12, mistura(58, 70, k), 20, 1, -4, 0.2 + 0.6 * k, 0.45);
    poe(osso, Math.min(1, a + 0.02), ang + 3, -12, mistura(34, 40, k), 18, 2, -3, 0.15 + 0.6 * k, 0.4);
  }
  // coberteiras menores: escamas ao longo do braço inteiro
  for (let i = 0; i < 40; i++) {
    const k = i / 39, t = k * 3; const osso = Math.min(2, Math.floor(t)), a = t - osso;
    const ang = osso === 0 ? mistura(-38, -16, a) : osso === 1 ? mistura(-8, 14, a) : mistura(18, 70, a);
    poe(osso, a, ang + (i % 2 ? 5 : -3), -12, 17 + (i % 3) * 5, 14, 3, 0, 0.05 + 0.6 * k, 0.35);
  }
  return penas;
}


/* ---- o esqueleto em repouso: em torno de que ponto cada osso gira (x, y do Atlas) ---- */
const PIVO = new Array(N_OSSOS);
PIVO[OSSO.PELVE] = J.quadril; PIVO[OSSO.TRONCO] = J.lombo; PIVO[OSSO.PESC1] = J.pesc1; PIVO[OSSO.PESC2] = J.pesc2; PIVO[OSSO.CABECA] = J.nuca;
for (const d of [0, LADO2]) {
  PIVO[OSSO.A_BRACO + d] = J.espadua; PIVO[OSSO.A_ANTE + d] = J.cotovelo; PIVO[OSSO.A_CANELA + d] = J.joelho; PIVO[OSSO.A_DIGITO + d] = J.boletoA;
  PIVO[OSSO.P_COXA + d] = J.quadril; PIVO[OSSO.P_PERNA + d] = J.soldra; PIVO[OSSO.P_CANELA + d] = J.jarrete; PIVO[OSSO.P_DIGITO + d] = J.boletoP;
}
const vet = (a, b) => [b[0] - a[0], b[1] - a[1]];
const ang = (v) => Math.atan2(v[1], v[0]);
const gira = (v, t) => { const c = Math.cos(t), s = Math.sin(t); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };
const PINCA = 6;   // do centro da sola à pinça do casco
const A1 = vet(J.espadua, J.cotovelo), A2 = vet(J.cotovelo, J.joelho), A3 = vet(J.joelho, J.boletoA), A4 = vet(J.boletoA, J.soloA);
const P1 = vet(J.quadril, J.soldra), P2 = vet(J.soldra, J.jarrete), P3 = vet(J.jarrete, J.boletoP), P4 = vet(J.boletoP, J.soloP);

/* ---- a marcha ----
   Quatro tempos, sem suspensão, nunca com menos de dois cascos no chão. Os tempos são os da marcha picada medidos em
   57 Mangalarga Marchador (medianas; Santos et al., Animals, 2026, 16(23), 3887, tabela 2), em % da passada:
   tríplice com os dois posteriores 14,60; tríplice com os dois anteriores 2,05; lateral 44,95; diagonal 35,87.
   No desenho o diagonal fica com 38,40: o estudo ainda mede 1,44 com um só posterior no chão, que aqui não existe.
   Desses números saem o apoio de cada membro e a defasagem: o posterior apoia 57,3% do ciclo, o anterior 51,025%,
   e o anterior pousa 26,5% do ciclo depois do posterior do mesmo lado.
   A ordem das pisadas não vem do artigo: é a do «Pégaso Lab 3D» (anterior esquerdo, posterior direito, anterior
   direito, posterior esquerdo). avanco: quanto o corpo anda por passada, em cm; é limite do desenho, não medida. */
export const MARCHA = { apoioA: 0.51025, apoioP: 0.573, fases: { a0: 0, p1: 0.235, a1: 0.5, p0: 0.735 }, avanco: 118, erguerA: 13, erguerP: 8, assenta: 4 };
const apoioDe = (k) => (k[0] === 'a' ? MARCHA.apoioA : MARCHA.apoioP);
/* quantas patas estão no chão na fase f (0 a 1) */
export function apoios(f) {
  let n = 0; for (const k in MARCHA.fases) { const u = (((f - MARCHA.fases[k]) % 1) + 1) % 1; if (u < apoioDe(k)) n++; } return n;
}
/* a pata na fase u do seu ciclo, com apoio d: [avanço do casco (cm, 0 no meio do apoio), altura, voo (0 no apoio, 0 a 1 no ar)] */
function pata(u, d, amp, erguer) {
  if (u < d) return [amp * (0.5 - u / d), 0, 0, 0, suave(limite((u / d - 0.84) / 0.16))];
  const s = (u - d) / (1 - d);
  return [amp * (-0.5 + (0.5 - 0.5 * Math.cos(Math.PI * s))), erguer * Math.pow(Math.sin(Math.PI * s), 0.9), s, 1, Math.pow(1 - s, 3)];
}
/* dois ossos até um alvo: devolve o giro do primeiro osso e o do segundo (composto) */
function alcance(P, alvo, v1, comp, sinal) {
  const L1 = Math.hypot(v1[0], v1[1]), Lc = Math.hypot(comp[0], comp[1]);
  let dx = alvo[0] - P[0], dy = alvo[1] - P[1], d = Math.hypot(dx, dy);
  d = limite(d, Math.abs(L1 - Lc) + .5, L1 + Lc - .3);
  const A = Math.acos(limite((L1 * L1 + d * d - Lc * Lc) / (2 * L1 * d), -1, 1));
  const dir = Math.atan2(dy, dx), a1 = dir + sinal * A;
  const E = [P[0] + L1 * Math.cos(a1), P[1] + L1 * Math.sin(a1)];
  // se o alvo ficou fora de alcance, o segundo osso aponta para ele
  return [a1 - ang(v1), Math.atan2(alvo[1] - E[1], alvo[0] - E[0]) - ang(comp)];
}

/* Recolhidas no salto: giro de cada osso do anterior em relação ao tronco (graus): braço, antebraço, canela, dígito.
   O antebraço vai à frente, a canela dobra para baixo e para trás, o casco fecha. Uma perna um pouco mais alta que a outra. */
/* O salto: quanto o corpo inclina (graus, em cada tempo), avança e sobe (cm), quanto a garupa baixa no recolher,
   quanto os posteriores ficam para trás no ar e quanto a pinça aponta para baixo. */
const SALTO = { inclina: [4, 12, 2], avanca: [24, 10], sobe: [10, 36], agacha: 25, atras: 34, ponta: 30 };
/* No ar, os posteriores não ficam pendurados: seguem para trás e recolhem, com o jarrete dobrado. Onde fica a pinça de
   cada um em relação ao quadril (cm), quanto o jarrete fecha e quanto a pinça aponta para trás (graus). */
const NO_AR = [{ pe: [-90, -40], dobra: 58, ponta: 58 }, { pe: [-74, -54], dobra: 46, ponta: 50 }];
const RECOLHE = [[-6, 52, -92, -128], [-1, 65, -76, -112]];
/* A corrida (galope), só na chegada do Olimpo: quatro batidas e um tempo de suspensão. É desenho, não medida.
   apoio: fração da passada em que cada casco fica no chão; fases: quando cada um pousa (os dois posteriores, depois
   os dois anteriores; de 0,66 a 1 nenhum toca o chão); avanco: chão por passada, em cm; balanco: quanto o corpo
   oscila entre a garupa e a frente, em graus; baixa: quanto o corpo desce; estica: quanto o pescoço estende. */
export const GALOPE = { apoio: 0.25, fases: { p0: 0, p1: 0.1, a0: 0.3, a1: 0.42 }, avanco: 300, erguerA: 30, erguerP: 22, dobraA: 100, dobraP: 56, balanco: 5.6, baixa: 9, sobe: 5, estica: 9 };

function esqueleto(E, p) {
  const { th, ox, oy } = E;
  const g = limite(p.passo ?? 1), gl = limite(p.galope || 0), mg = 1 - gl, sl = limite(p.salto || 0), fase = (((p.fase || 0) % 1) + 1) % 1, t4 = fase * 2 * TAU;
  // o salto, em três tempos: recolhe (a garupa baixa e os jarretes fecham), impulsiona (o corpo sobe à frente e as
  // dianteiras dobram) e sai do chão, com os posteriores estendidos para trás
  const sa = suave(limite(sl / 0.32)), sb = suave(limite((sl - 0.28) / 0.34)), sc = suave(limite((sl - 0.58) / 0.42));
  const agacha = sa * (1 - sb), rf = suave(limite((sl - 0.24) / 0.3)), paira = sc * Math.sin((p.tempo || 0) * 1.25);
  const noAr = suave(limite((sl - 0.66) / 0.34)), sobeAng = (p.empina || 0) * 5;   // empina: o corpo aponta para cima enquanto ele sobe
  const poe = (b, pai, giro) => {
    th[b] = th[pai] + giro; const c = Math.cos(th[pai]), s = Math.sin(th[pai]), x = PIVO[b][0] - PIVO[pai][0], y = PIVO[b][1] - PIVO[pai][1];
    ox[b] = ox[pai] + x * c - y * s; oy[b] = oy[pai] + x * s + y * c;
  };
  // o eixo: pelve, tronco, pescoço, cabeça
  const tg = fase * TAU, vai = g * gl * (1 - sc);   // a corrida some quando ele sai do chão
  th[OSSO.PELVE] = (SALTO.inclina[0] * sa + SALTO.inclina[1] * sb * (1 - 0.55 * sc) + SALTO.inclina[2] * sc + sobeAng + g * mg * 0.5 * Math.sin(t4 + 0.4) + vai * GALOPE.balanco * Math.cos(tg - 0.3)) * grau;
  ox[OSSO.PELVE] = J.quadril[0] - 5 * agacha + SALTO.avanca[0] * sb + SALTO.avanca[1] * sc;
  oy[OSSO.PELVE] = J.quadril[1] - SALTO.agacha * agacha + SALTO.sobe[0] * sb + SALTO.sobe[1] * sc + 1.8 * paira - g * MARCHA.assenta + g * mg * 0.7 * Math.sin(t4 + 1.2) + vai * (GALOPE.sobe * Math.cos(tg - 5.3) - GALOPE.baixa);
  poe(OSSO.TRONCO, OSSO.PELVE, (2 * sa + 2 * sb) * grau);
  poe(OSSO.PESC1, OSSO.TRONCO, (-4 * sa - 3 * sb + g * mg * 1.4 * Math.sin(t4 + 2.2) - vai * (GALOPE.estica + 2.5 * Math.cos(tg - 0.3))) * grau);
  poe(OSSO.PESC2, OSSO.PESC1, -3 * sb * grau);
  poe(OSSO.CABECA, OSSO.PESC2, (-2 * sa - 4 * sb + g * mg * 1.2 * Math.sin(t4 + 2.9) + vai * 5) * grau);
  const mundo = (b, q) => { const c = Math.cos(th[b]), s = Math.sin(th[b]), x = q[0] - PIVO[b][0], y = q[1] - PIVO[b][1]; return [ox[b] + x * c - y * s, oy[b] + x * s + y * c]; };
  const cadeia = (b0, P, a, v1, v2, v3) => {   // põe os quatro ossos de um membro a partir dos giros
    th[b0] = a[0]; ox[b0] = P[0]; oy[b0] = P[1];
    let q = gira(v1, a[0]); th[b0 + 1] = a[1]; ox[b0 + 1] = P[0] + q[0]; oy[b0 + 1] = P[1] + q[1];
    q = gira(v2, a[1]); th[b0 + 2] = a[2]; ox[b0 + 2] = ox[b0 + 1] + q[0]; oy[b0 + 2] = oy[b0 + 1] + q[1];
    q = gira(v3, a[2]); th[b0 + 3] = a[3]; ox[b0 + 3] = ox[b0 + 2] + q[0]; oy[b0 + 3] = oy[b0 + 2] + q[1];
  };
  for (const lado of [0, 1]) {
    // anterior. No apoio o casco fica parado no chão e a espádua desliza um pouco com ele; no fim do apoio o talão
    // sai primeiro (o casco gira na pinça); no ar o joelho dobra e o casco avança.
    {
      const u = (((fase - MARCHA.fases['a' + lado]) % 1) + 1) % 1; let [av, alt, s, ar, sai] = pata(u, MARCHA.apoioA, MARCHA.avanco * MARCHA.apoioA * g, MARCHA.erguerA * g);
      let dig = (-24 * sai - 40 * Math.sin(Math.PI * Math.pow(s, 0.7)) * ar) * grau * g, dobra = 58 * grau * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 1.2) * ar * g;
      if (gl > 0) {   // na corrida: apoio curto, passada longa, o joelho fecha no ar
        const uG = (((fase - GALOPE.fases['a' + lado]) % 1) + 1) % 1, [avG, altG, sG, arG, saiG] = pata(uG, GALOPE.apoio, GALOPE.avanco * GALOPE.apoio * g, GALOPE.erguerA * g);
        const digG = (-30 * saiG - 52 * Math.sin(Math.PI * Math.pow(sG, 0.7)) * arG) * grau * g, dobraG = GALOPE.dobraA * grau * Math.pow(Math.sin(Math.PI * Math.pow(sG, 0.8)), 1.2) * arG * g;
        av = mistura(av, avG + 6, gl); alt = mistura(alt, altG, gl); dig = mistura(dig, digG, gl); dobra = mistura(dobra, dobraG, gl); if (gl > 0.5) ar = arG;
      }
      const pinca = [J.soloA[0] - 3 + av + PINCA, J.soloA[1] + alt], q4 = gira([A4[0] + PINCA, A4[1]], dig), bol = [pinca[0] - q4[0], pinca[1] - q4[1]];
      const P = mundo(OSSO.TRONCO, [J.espadua[0] + av * 0.14, J.espadua[1]]), comp = [A2[0] + gira(A3, -dobra)[0], A2[1] + gira(A3, -dobra)[1]];
      const [a1, a2] = alcance(P, bol, A1, comp, -1);
      const T = th[OSSO.TRONCO], R = RECOLHE[lado], b0 = OSSO.A_BRACO + lado * LADO2;
      cadeia(b0, P, [mistura(a1, T + R[0] * grau, rf), mistura(a2, T + R[1] * grau, rf), mistura(a2 - dobra, T + R[2] * grau, rf), mistura(dig, T + R[3] * grau, rf)], A1, A2, A3);
      const q = gira(A4, th[b0 + 3]); E.sola[lado * 2] = ox[b0 + 3] + q[0]; E.sola[lado * 2 + 1] = oy[b0 + 3] + q[1]; E.voo[lado] = rf > 0.02 ? 1 : ar;
    }
    // posterior: no recolher o casco fica no chão, com soldra e jarrete mais fechados; no ar, a perna estende para trás
    {
      const u = (((fase - MARCHA.fases['p' + lado]) % 1) + 1) % 1; let [av, alt, s, ar, sai] = pata(u, MARCHA.apoioP, MARCHA.avanco * MARCHA.apoioP * g, MARCHA.erguerP * g);
      let dig = (-22 * sai - 30 * Math.sin(Math.PI * Math.pow(s, 0.7)) * ar) * grau * g, dobra = 24 * grau * Math.sin(Math.PI * Math.pow(s, 0.9)) * ar * g;
      if (gl > 0) {
        const uG = (((fase - GALOPE.fases['p' + lado]) % 1) + 1) % 1, [avG, altG, sG, arG, saiG] = pata(uG, GALOPE.apoio, GALOPE.avanco * GALOPE.apoio * g, GALOPE.erguerP * g);
        const digG = (-26 * saiG - 36 * Math.sin(Math.PI * Math.pow(sG, 0.7)) * arG) * grau * g, dobraG = GALOPE.dobraP * grau * Math.sin(Math.PI * Math.pow(sG, 0.9)) * arG * g;
        av = mistura(av, avG + 4, gl); alt = mistura(alt, altG, gl); dig = mistura(dig, digG, gl); dobra = mistura(dobra, dobraG, gl); if (gl > 0.5) ar = arG;
      }
      const NA = NO_AR[lado], bate = noAr * 3 * Math.sin((p.tempo || 0) * 1.25 + lado * 1.9);
      dig -= SALTO.ponta * sc * (1 - noAr) * grau; dobra += 22 * agacha * grau;
      dig = mistura(dig, -NA.ponta * grau, noAr); dobra = mistura(dobra, NA.dobra * grau, noAr);
      const P = [ox[OSSO.PELVE], oy[OSSO.PELVE]], cP = Math.cos(th[OSSO.PELVE]), sP = Math.sin(th[OSSO.PELVE]);
      const chao2 = [J.soloP[0] + 5 + av + sa * (lado ? -5 : 7) - SALTO.atras * sc + PINCA, J.soloP[1] + alt];
      // no ar o pé acompanha o corpo: a posição dele gira com a pelve
      const ar2 = [P[0] + NA.pe[0] * cP - (NA.pe[1] + bate) * sP, P[1] + NA.pe[0] * sP + (NA.pe[1] + bate) * cP];
      const pinca = [mistura(chao2[0], ar2[0], noAr), mistura(chao2[1], ar2[1], noAr)], q4 = gira([P4[0] + PINCA, P4[1]], dig), bol = [pinca[0] - q4[0], pinca[1] - q4[1]];
      const comp = [P2[0] + gira(P3, dobra)[0], P2[1] + gira(P3, dobra)[1]];
      const [a1, a2] = alcance(P, bol, P1, comp, 1), b0 = OSSO.P_COXA + lado * LADO2;
      cadeia(b0, P, [a1, a2, a2 + dobra, dig], P1, P2, P3);
      const q = gira(P4, th[b0 + 3]); E.sola[4 + lado * 2] = ox[b0 + 3] + q[0]; E.sola[5 + lado * 2] = oy[b0 + 3] + q[1]; E.voo[2 + lado] = sc > 0.02 ? 1 : ar;
    }
  }
}

export function criar(op = {}) {
  // o corpo não leva mais pontos (nCorpo fica para provas). Fios: [quantos, pontos em cada um]. Penas: pontos por linha.
  const nCorpo = op.nCorpo ?? 0, nSela = 0, nPele = nCorpo;
  const FIOS = { crina: [64, 8], topete: [12, 5], cauda: [34, 12], ...(op.fios || {}) }, PP = op.passosPena ?? 9;
  const nCrina = FIOS.crina[0] * FIOS.crina[1], nTopete = FIOS.topete[0] * FIOS.topete[1], nCauda = FIOS.cauda[0] * FIOS.cauda[1];
  const rnd = sorteio(op.semente ?? 20261229);
  const m = construir(), idx = m.idx, nT = idx.length / 3;
  // vértices extras, sem triângulo: raízes da crina e do topete, o sabugo da cauda e as raízes das asas
  const NC = 44, NTp = 8, extra = [];
  for (let k = 0; k < NC; k++) { const q = catmull(CRINA_S, k / (NC - 1)); extra.push({ p: [q[0], q[1], 0], w: pesoEixo(q[0]) }); }
  for (let k = 0; k < NTp; k++) { const q = catmull(TOPETE_S, k / (NTp - 1)); extra.push({ p: [q[0], q[1], 0], w: [OSSO.CABECA, OSSO.CABECA, 0] }); }
  extra.push({ p: [J.sabugo[0], J.sabugo[1], 0], w: [OSSO.PELVE, OSSO.PELVE, 0] });
  for (const lado of [1, -1]) extra.push({ p: [J.asa[0], J.asa[1], J.asa[2] * lado], w: [OSSO.TRONCO, OSSO.TRONCO, 0] });
  const nV = m.nV + extra.length;
  const rep = new Float32Array(nV * 3), oa = new Uint8Array(nV), ob = new Uint8Array(nV), wb = new Float32Array(nV);
  rep.set(m.pos); oa.set(m.oa); ob.set(m.ob); wb.set(m.wb);
  extra.forEach((e, k) => { const v = m.nV + k; rep.set(e.p, v * 3); oa[v] = e.w[0]; ob[v] = e.w[1]; wb[v] = e.w[2]; });
  const vCrina = m.nV, vTopete = vCrina + NC, vSabugo = vTopete + NTp, vAsa = vSabugo + 1;

  // área de cada triângulo, pesada pelo que a parte pede, para espalhar os pontos
  const acum = new Float32Array(nT), acumS = new Float32Array(nT); let soma = 0, somaS = 0;
  for (let t = 0; t < nT; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ux = rep[b] - rep[a], uy = rep[b + 1] - rep[a + 1], uz = rep[b + 2] - rep[a + 2], vx = rep[c] - rep[a], vy = rep[c + 1] - rep[a + 1], vz = rep[c + 2] - rep[a + 2];
    // o pescoço leva mais pontos: é ele que se vê da sela
    const pesc = m.parte[t] === 'tronco' ? 1 + 1.3 * suave(limite((rep[a] - 118) / 22)) : 1;
    soma += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * m.dens[t] * pesc; acum[t] = soma;
    // pontos a mais para a vista da sela: só pescoço, cabeça e orelhas
    const ms = m.parte[t] === 'tronco' ? suave(limite((rep[a] - 106) / 16)) : m.parte[t] === 'cabeca' || m.parte[t] === 'orelha' ? 1 : 0;
    somaS += (soma - (t ? acum[t - 1] : 0)) * ms; acumS[t] = somaS;
  }
  const sorteia = (ac, tot) => { const r = rnd() * tot; let lo = 0, hi = nT - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (ac[md] < r) lo = md + 1; else hi = md; } return lo; };

  const penas = penasDaAsa();
  // cada pena é desenhada em linhas: as grandes, a haste e as duas bordas; as coberteiras, as bordas; as menores, um risco
  const tracoDaPena = (p) => (p.camada === 0 ? [[0, PP], [-1, PP], [1, PP]] : p.camada === 3 ? [[0, 3]] : [[1, PP]]);
  const nAsa = penas.reduce((n, p) => n + tracoDaPena(p).reduce((a, t) => a + t[1], 0), 0);
  // por vértice da malha: de que casco ele é (a ordem de E.voo) e quanto do contorno aparece nele (a espádua e a
  // coxa, por dentro do tronco, não levam traço)
  const vCasco = new Int8Array(nV).fill(-1), vFora = new Float32Array(nV).fill(1);
  for (let t = 0; t < nT; t++) for (let q = 0; q < 3; q++) {
    const v = idx[t * 3 + q], pt = m.parte[t];
    if (pt === 'casco') for (const lado of [0, 1]) { if (oa[v] === OSSO.A_DIGITO + lado * LADO2) vCasco[v] = lado; if (oa[v] === OSSO.P_DIGITO + lado * LADO2) vCasco[v] = 2 + lado; }
    else if (pt === 'anterior' || pt === 'posterior') vFora[v] = suave(limite((foraDoTronco(rep[v * 3], rep[v * 3 + 1], rep[v * 3 + 2]) - 1.06) / 0.3));
  }
  // por triângulo: o grupo (para o desenho em 2D pintar de trás para a frente) e o casco
  const GRUPOS = ['tronco', 'cabeca', 'orelha+', 'orelha-', 'anterior+', 'anterior-', 'posterior+', 'posterior-'];
  const triGrupo = new Uint8Array(nT), triCasco = new Int8Array(nT).fill(-1);
  for (let t = 0; t < nT; t++) {
    const v = idx[t * 3]; let pt = m.parte[t];
    if (pt === 'casco') { triCasco[t] = vCasco[v]; pt = vCasco[v] < 2 ? 'anterior' : 'posterior'; }
    triGrupo[t] = Math.max(0, GRUPOS.indexOf(pt === 'tronco' || pt === 'cabeca' ? pt : pt + (rep[v * 3 + 2] + rep[idx[t * 3 + 1] * 3 + 2] + rep[idx[t * 3 + 2] * 3 + 2] >= 0 ? '+' : '-')));
  }
  const nFio = nCrina + nTopete + nCauda, N = nPele + nFio + nAsa * 2;
  const E = {
    malha: { idx, nV, nMalha: m.nV, triGrupo, triCasco, GRUPOS }, penas, vCasco, vFora, vOuro: new Float32Array(nV), N, nCorpo, nSela, nPele, nCrina, nTopete, nCauda, nAsa, rep, oa, ob, wb, vCrina, vTopete, vSabugo, vAsa, NC, NTp,
    sola: new Float32Array(8), voo: new Float32Array(4), th: new Float32Array(N_OSSOS), ox: new Float32Array(N_OSSOS), oy: new Float32Array(N_OSSOS),
    pos: new Float32Array(N * 3), nor: new Float32Array(N * 3),
    tam: new Float32Array(N), tipo: new Float32Array(N), luz: new Float32Array(N), luz0: new Float32Array(N),
    tri: new Uint16Array(N), b0: new Float32Array(N), b1: new Float32Array(N), ex: new Float32Array(N), ey: new Float32Array(N), sem: new Float32Array(N),
    pena: new Uint16Array(N), lado: new Int8Array(N), liso: new Float32Array(N), casco: new Int8Array(N).fill(-1),
    V: new Float32Array(nV * 3), VN: new Float32Array(nV * 3),
  };
  let i = 0;
  for (let k = 0; k < nPele; k++, i++) {
    let t, u, v;
    for (let tenta = 0; tenta < 12; tenta++) {
      t = k < nCorpo ? sorteia(acum, soma) : sorteia(acumS, somaS); u = rnd(); v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const pt = m.parte[t]; if (pt !== 'anterior' && pt !== 'posterior') break;
      const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3, w = 1 - u - v;
      const qx = w * rep[a] + u * rep[b] + v * rep[c], qy = w * rep[a + 1] + u * rep[b + 1] + v * rep[c + 1], qz = w * rep[a + 2] + u * rep[b + 2] + v * rep[c + 2];
      if (dentroDoTronco(qx, qy, qz)) continue;
      // onde a espádua e a coxa saem do tronco, a normal do ponto acompanha a do flanco: sem isso a luz de contorno
      // desenha um aro em volta de cada uma
      const ls = 1 - suave(limite((foraDoTronco(qx, qy, qz) - 0.96) / 0.42));
      if (ls > 0) {
        // a parede em volta da espádua e da coxa, vista de lado, empilha pontos numa linha: fica só um quarto deles
        const e1 = [rep[b] - rep[a], rep[b + 1] - rep[a + 1], rep[b + 2] - rep[a + 2]], e2 = [rep[c] - rep[a], rep[c + 1] - rep[a + 1], rep[c + 2] - rep[a + 2]];
        const nz = e1[0] * e2[1] - e1[1] * e2[0], nl = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], nz) || 1;
        if (Math.abs(nz) / nl < 0.62 * ls + 0.2 && rnd() > 0.25 && tenta < 11) continue;
      }
      E.liso[i] = ls;
      break;
    }
    E.tri[i] = t; E.b0[i] = u; E.b1[i] = v;
    {   // o ponto é de um casco quando o triângulo segue o dígito e fica rente ao chão: guarda qual dos quatro (a ordem de E.voo)
      const va = idx[t * 3], osso = oa[va], alto = (rep[va * 3 + 1] + rep[idx[t * 3 + 1] * 3 + 1] + rep[idx[t * 3 + 2] * 3 + 1]) / 3;
      if (alto < 11) for (const lado of [0, 1]) { if (osso === OSSO.A_DIGITO + lado * LADO2) E.casco[i] = lado; if (osso === OSSO.P_DIGITO + lado * LADO2) E.casco[i] = 2 + lado; }
    }
    E.ex[i] = (rnd() - 0.5) * 0.9; E.sem[i] = rnd(); E.tipo[i] = 0;
    E.tam[i] = 0.8 + rnd() * 0.8; E.luz[i] = 0.75 + rnd() * 0.5;
  }
  // fios: tri guarda a raiz (crina e topete: posição ao longo da linha; cauda: o sabugo), b0 a fração até a raiz
  // seguinte, ex a posição ao longo do fio, da raiz (0) à ponta (1). linhas: os pares de pontos ligados por um traço.
  const linhas = [], faixas = {};
  const fio = ([nF, passos], tipo, raizes) => {
    for (let j = 0; j < nF; j++) {
      const f = rnd() * (raizes - 1), kq = Math.max(0, Math.min(raizes - 2, Math.floor(f))), lado = rnd() * 2 - 1, larg = rnd() * 2 - 1, s = rnd(), l = (tipo === 2 ? 0.26 : 0.3) + rnd() * 0.36;
      for (let k = 0; k < passos; k++, i++) {
        const r = k / (passos - 1);
        E.tri[i] = kq; E.b0[i] = raizes > 1 ? f - kq : 0; E.ex[i] = r; E.ey[i] = lado; E.b1[i] = larg; E.sem[i] = s; E.tipo[i] = tipo; E.tam[i] = 1;
        E.luz[i] = l * (1 - 0.55 * r * r);
        if (k) linhas.push(i - 1, i);
      }
    }
  };
  fio(FIOS.crina, 1, NC); fio(FIOS.topete, 4, NTp);
  faixas.crina = [0, linhas.length];   // crina e topete: desenhados por cima do pescoço, do lado que a câmera vê
  fio(FIOS.cauda, 2, 1);
  faixas.cauda = [faixas.crina[1], linhas.length];
  for (const lado of [1, -1]) {
    const ini = linhas.length;
    penas.forEach((p, j) => {
      for (const [v, passos] of tracoDaPena(p)) for (let k = 0; k < passos; k++, i++) {
        E.pena[i] = j; E.lado[i] = lado; E.tipo[i] = 3; E.ex[i] = 0.03 + 0.97 * k / (passos - 1); E.ey[i] = v; E.sem[i] = 0.5; E.tam[i] = 1;
        E.luz[i] = p.camada === 0 ? (v === 0 ? 0.3 : 0.7) : p.camada === 1 ? 0.34 : p.camada === 2 ? 0.26 : 0.24;
        if (k) linhas.push(i - 1, i);
      }
    });
    faixas[lado === 1 ? 'asaE' : 'asaD'] = [ini, linhas.length];
  }
  E.linhas = Uint16Array.from(linhas); E.faixas = faixas;
  E.luz0.set(E.luz);
  return E;
}

/* Posiciona tudo no instante dado.
   p.fase: fase da marcha, 0 a 1. p.passo: 1 marchando, 0 parado. p.salto: 0 no chão, 1 no ar, de 0 a 1 o salto inteiro.
   p.ergue: 0 asa deitada no flanco, 1 erguida. p.asa: 0 leque fechado, 1 aberto. p.batida: fase da batida de asa, em radianos.
   p.forca: amplitude da batida, 0 a 1. p.tempo: segundos, para o balanço da crina e da cauda.
   p.asaLuz: 0 sem asas, 1 com elas. p.sela: 1 acende os pontos a mais do pescoço, para a vista de quem monta.
   p.cascos: 0 a 1; com 1, o casco em apoio acende (E.vOuro) e o casco no ar apaga. */
export function posar(E, p) {
  const { malha, V, VN, rep, oa, ob, wb, th, ox, oy } = E, { idx, nV, nMalha } = malha;
  esqueleto(E, p);
  { const c = limite(p.cascos || 0), vc = E.vCasco, vo = E.vOuro; for (let v = 0; v < nV; v++) if (vc[v] >= 0) vo[v] = E.voo[vc[v]] ? 0 : c; }
  // 1. vértices: cada um segue dois ossos, no plano do perfil; a largura não muda
  const co = E._co || (E._co = new Float32Array(N_OSSOS)), si = E._si || (E._si = new Float32Array(N_OSSOS));
  for (let b = 0; b < N_OSSOS; b++) { co[b] = Math.cos(th[b]); si[b] = Math.sin(th[b]); }
  for (let v = 0; v < nV; v++) {
    const o = v * 3, x = rep[o], y = rep[o + 1], a = oa[v], b = ob[v], w = wb[v];
    let dx = x - PIVO[a][0], dy = y - PIVO[a][1];
    let X = ox[a] + dx * co[a] - dy * si[a], Y = oy[a] + dx * si[a] + dy * co[a];
    if (w > 0) { dx = x - PIVO[b][0]; dy = y - PIVO[b][1]; X += (ox[b] + dx * co[b] - dy * si[b] - X) * w; Y += (oy[b] + dx * si[b] + dy * co[b] - Y) * w; }
    V[o] = rep[o + 2]; V[o + 1] = Y; V[o + 2] = X - Z0;
  }
  // 2. normais por vértice
  VN.fill(0);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2];
    const vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    VN[a] += nx; VN[a + 1] += ny; VN[a + 2] += nz; VN[b] += nx; VN[b + 1] += ny; VN[b + 2] += nz; VN[c] += nx; VN[c + 1] += ny; VN[c + 2] += nz;
  }
  for (let i = 0; i < nMalha * 3; i += 3) { const l = Math.hypot(VN[i], VN[i + 1], VN[i + 2]) || 1; VN[i] /= l; VN[i + 1] /= l; VN[i + 2] /= l; }

  const { pos, nor, tri, b0, b1, ex, ey, sem, tipo } = E;
  const tempo = p.tempo || 0, g = limite(p.passo ?? 1);
  let i = 0;
  const selaL = limite(p.sela || 0), asaL = limite(p.asaLuz ?? 1), cascos = limite(p.cascos || 0), casco = E.casco;
  for (; i < E.nPele; i++) {
    if (i >= E.nCorpo) { E.luz[i] = E.luz0[i] * selaL; if (selaL < 0.01) continue; }
    else if (casco[i] >= 0) E.luz[i] = E.luz0[i] * (1 + cascos * (E.voo[casco[i]] ? -0.86 : 1.6));
    const k = tri[i] * 3, a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const u = b0[i], v = b1[i], w = 1 - u - v;
    let px = w * V[a] + u * V[b] + v * V[c], py = w * V[a + 1] + u * V[b + 1] + v * V[c + 1], pz = w * V[a + 2] + u * V[b + 2] + v * V[c + 2];
    let nx = w * VN[a] + u * VN[b] + v * VN[c], ny = w * VN[a + 1] + u * VN[b + 1] + v * VN[c + 1], nz = w * VN[a + 2] + u * VN[b + 2] + v * VN[c + 2];
    let l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const ls = E.liso[i];
    if (ls > 0) { nx += ((px > 0 ? 1 : -1) - nx) * ls; ny -= ny * ls * 0.8; nz -= nz * ls * 0.8; l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
    const o = i * 3; pos[o] = px + nx * ex[i]; pos[o + 1] = py + ny * ex[i]; pos[o + 2] = pz + nz * ex[i]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
  }
  // 2b. os fios. Crina e topete caem da linha do pescoço e da fronte; a cauda pende do sabugo. Todos pendem para o chão,
  // qualquer que seja a inclinação do corpo, e balançam com a marcha.
  const cT = Math.cos(th[OSSO.CABECA]), sT = Math.sin(th[OSSO.CABECA]);
  const nFio = E.nCrina + E.nTopete + E.nCauda, sab = E.vSabugo * 3, garupa = th[OSSO.PELVE];
  const leva = 0.95 * suave(limite(((p.salto || 0) - 0.45) / 0.55)) + 0.42 * limite(p.galope || 0) * (1 - limite(p.salto || 0));
  for (const fim = i + nFio; i < fim; i++) {
    const tp = tipo[i], r = ex[i], s = sem[i], lado = ey[i], o = i * 3;
    let px, py, pz, nx, ny, nz;
    if (tp === 2) {
      // cauda: o caminho da cauda do Atlas, do sabugo até abaixo do jarrete; engrossa no meio e afina na ponta
      const comp = 0.72 + 0.33 * s, q = catmull(CAUDA_S, r * comp), q0 = CAUDA_S[0];
      const vai = gira([q[0] - q0[0], q[1] - q0[1]], garupa * (1 - limite(r * 3)) - leva * limite(r * 2.2));   // só o sabugo acompanha a garupa; na corrida e no voo a cauda vai para trás
      const gros = (2.2 + 9 * Math.sin(Math.PI * Math.pow(r, 0.8)) * (0.7 + 0.3 * s)) * (0.6 + 0.4 * Math.abs(b1[i]));
      const onda = Math.sin(tempo * 2.6 - r * 3.1 + s * 1.3) * (1.5 + 5 * g) * r * r;
      px = V[sab] + lado * gros * 0.8 + onda; py = V[sab + 1] + vai[1] - Math.abs(b1[i]) * r * 2; pz = V[sab + 2] + vai[0] + b1[i] * gros * 0.55 - g * 5 * r * r;
      nx = lado * 0.7; ny = 0.35; nz = -0.6;
    } else if (tp === 1) {
      // crina: cai para o lado direito do pescoço, o que a câmera vê; mais longa no meio
      const a = (E.vCrina + tri[i]) * 3, b = a + 3, f = b0[i];
      const comp = (15 + 11 * s) * (0.75 + 0.25 * Math.sin(Math.PI * (tri[i] + f) / (E.NC - 1)));
      const cai = lado > -0.56 ? -1 : 1, onda = Math.sin(tempo * 3.1 - r * 2.2 + s * TAU) * (0.5 + 1.6 * g) * r;
      px = mistura(V[a], V[b], f) + cai * (2.2 + 5.6 * Math.pow(r, 0.7)) + onda; py = mistura(V[a + 1], V[b + 1], f) + 3.5 * (1 - r) - comp * Math.pow(r, 1.25); pz = mistura(V[a + 2], V[b + 2], f) - r * (3 + 4 * s) - g * 3 * r;
      nx = cai * 0.8; ny = 0.5; nz = -0.2;
    } else {
      // topete: mecha que cai sobre a fronte, no eixo da cabeça
      const a = (E.vTopete + tri[i]) * 3, b = a + 3, f = b0[i], comp = 5 + 5 * s;
      const dz = 0.643 * cT + 0.766 * sT, dy = 0.643 * sT - 0.766 * cT;   // o eixo da cabeça, da nuca para o focinho
      px = mistura(V[a], V[b], f) + lado * (1.2 + 2.6 * r); py = mistura(V[a + 1], V[b + 1], f) + dy * comp * r + 1.2; pz = mistura(V[a + 2], V[b + 2], f) + dz * comp * r + 1.5 * (1 - r);
      nx = lado * 0.5; ny = 0.5; nz = 0.7;
    }
    pos[o] = px; pos[o + 1] = py; pos[o + 2] = pz; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
  }

  // 3. as asas
  const oA = suave(limite(p.ergue ?? 1)), leque = limite(p.asa), forca = (p.forca ?? 1) * oA * suave(leque), bat = p.batida || 0;
  const braco = BRACO_FECHADO.map((f, j) => [mistura(f[0], BRACO_ABERTO[j][0], oA), mistura(f[1], BRACO_ABERTO[j][1], oA)]);
  const penas = E.penas, nP = penas.length;
  if (!E._pena) E._pena = new Float32Array(nP * 6);
  const G = E._pena;
  for (let j = 0; j < nP; j++) {
    const f = penas[j], r0 = braco[f.osso], r1 = braco[f.osso + 1];
    const oj = suave(limite((leque - f.ordem * 0.45) / 0.55));
    const ang = mistura(f.angFechada, mistura(f.angErguida, f.angAberta, oj), oA) + Math.sin(bat - 0.8 - f.ordem * 0.9) * 0.05 * forca * f.ordem;
    G[j * 6] = mistura(r0[0], r1[0], f.a); G[j * 6 + 1] = mistura(r0[1], r1[1], f.a); G[j * 6 + 2] = ang;
    G[j * 6 + 3] = f.comp * mistura(f.osso === 2 ? 0.5 : f.osso === 1 ? 0.7 : 0.8, 1, oA);
    G[j * 6 + 4] = mistura(0.42, mistura(0.72, 1, oj), oA);
  }
  for (const lado of [1, -1]) {
    // a asa nasce na espádua (alto da escápula) e o seu plano acompanha em parte a inclinação do tronco
    const rz = (lado === 1 ? E.vAsa : E.vAsa + 1) * 3;
    const Rx = V[rz] + lado * mistura(4, 1, oA), Ry = V[rz + 1] + mistura(-10, 2, oA), Rz = V[rz + 2] - mistura(4, 0, oA);
    const sig = (mistura(5, mistura(9, 29, suave(leque)), oA) + Math.sin(bat) * 17 * forca) * grau, rho = mistura(3, mistura(6, 13, leque), oA) * grau;
    // base do plano da asa: Q para cima e para fora, P para trás, Nn para fora do corpo
    let Qx = lado * Math.sin(sig), Qy = Math.cos(sig), Qz = 0;
    let Px = lado * Math.sin(rho), Py = 0, Pz = -Math.cos(rho);
    {
      const a = E.th[OSSO.TRONCO] * 0.45, ca = Math.cos(a), sa = Math.sin(a);
      let t = Qy * ca + Qz * sa; Qz = Qz * ca - Qy * sa; Qy = t;
      t = Py * ca + Pz * sa; Pz = Pz * ca - Py * sa; Py = t;
    }
    let Nx = Qy * Pz - Qz * Py, Ny = Qz * Px - Qx * Pz, Nz = Qx * Py - Qy * Px;
    if (Nx * lado < 0) { Nx = -Nx; Ny = -Ny; Nz = -Nz; }
    const nl = Math.hypot(Nx, Ny, Nz) || 1; Nx /= nl; Ny /= nl; Nz /= nl;
    for (let k = 0; k < E.nAsa; k++, i++) {
      const j = E.pena[i], f = penas[j], u = ex[i], v = ey[i];
      const ang = G[j * 6 + 2] + f.curva * u * u, comp = G[j * 6 + 3];
      const angM = G[j * 6 + 2] + f.curva * u * u / 3;
      const dp = Math.cos(angM), dq = Math.sin(angM), ep = -Math.sin(ang), eq = Math.cos(ang);
      // perfil da pena: estreita na base, larga no meio, ponta arredondada ou afilada
      const perfil = Math.pow(Math.min(1, u * 3.4), 0.6) * Math.pow(1 - Math.pow(u, f.ponta > 0.8 ? 2.6 : 4.5), 0.5);
      const lat = v * f.larg * 0.5 * perfil;
      const pp = G[j * 6] + dp * comp * u + ep * lat, qq = G[j * 6 + 1] + dq * comp * u + eq * lat;
      // relevo: camadas por cima umas das outras e a ponta que verga na batida
      const verga = Math.pow(limite(qq / 300), 2) * 46 * forca * Math.sin(bat - 1.0);
      const fora = f.camada * 1.6 + 1.2 - Math.abs(v) * 1.4 * (f.camada === 0 ? 1 : 0.5) + verga;
      const o = i * 3;
      E.luz[i] = E.luz0[i] * G[j * 6 + 4] * asaL;   // dobrada, a asa se sobrepõe: menos luz por ponto
      const ps = pp * ESCALA_ASA, qs = qq * ESCALA_ASA;
      pos[o] = Rx + Px * ps + Qx * qs + Nx * fora;
      pos[o + 1] = Ry + Py * ps + Qy * qs + Ny * fora;
      pos[o + 2] = Rz + Pz * ps + Qz * qs + Nz * fora;
      // normal: a do plano, inclinada pela posição na largura da pena
      const ix = Px * ep + Qx * eq, iy = Py * ep + Qy * eq, iz = Pz * ep + Qz * eq;
      let ax = Nx + ix * v * 0.75, ay = Ny + iy * v * 0.75, az = Nz + iz * v * 0.75;
      const al = Math.hypot(ax, ay, az) || 1;
      nor[o] = ax / al; nor[o + 1] = ay / al; nor[o + 2] = az / al;
    }
  }
  return E;
}

/* ---- enquadramento e luz, iguais para o WebGL e para o desenho em 2D ---- */
export const LUZ = (() => { const v = [-0.42, 0.66, 0.62], l = Math.hypot(...v); return v.map((c) => c / l); })();
export const CENTRO = [0, 104, -4];    // centro do conjunto visto de fora
export const DISTANCIA = 1150;         // distância da câmera de fora
export const PERTO = [12, 36];         // da sela: os pontos se apagam entre estas distâncias da câmera

/* Giro da vista: R (3x3, por colunas) = arfagem (em x) · guinada (em y).
   ponto na vista = R · (ponto − alvo); a câmera fica a D do alvo, no eixo z da vista, e olha para ele.
   guinada 0 vê o animal de frente, 90 de perfil com a cabeça à direita, 180 de trás (a vista de quem monta). */
export function rotacao(guinada, arfagem) {
  const cy = Math.cos(guinada), sy = Math.sin(guinada), cx = Math.cos(arfagem), sx = Math.sin(arfagem);
  const Ry = [cy, 0, -sy, 0, 1, 0, sy, 0, cy];
  const Rx = [1, 0, 0, 0, cx, sx, 0, -sx, cx];
  const R = new Array(9); for (let c = 0; c < 3; c++) for (let l = 0; l < 3; l++) R[c * 3 + l] = Rx[l] * Ry[c * 3] + Rx[3 + l] * Ry[c * 3 + 1] + Rx[6 + l] * Ry[c * 3 + 2];
  return R;
}

/* a luz de um ponto, com a normal já na vista: [intensidade, luz principal, luz de contorno].
   A luz principal pesa mais que a de contorno: o volume aparece antes da silhueta. Mexeu aqui, mexa no shader de estudo.js. */
export function luzDoPonto(nx, ny, nz, tipo) {
  if (tipo > 0.5 && nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const frente = tipo > 0.5 ? 1 : suave(limite((nz + 0.30) / 0.40));
  const chave = Math.max(0, nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]);
  const borda = Math.pow(1 - Math.min(1, Math.abs(nz)), 2.0);
  return [(0.15 + 0.86 * chave + 0.48 * borda) * frente, chave, borda];
}
