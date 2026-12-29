/* Pégaso, estudo: o corpo.
   Mangalarga Marchador montado por seções a partir das medidas do «Atlas em camadas do Galeão LT»
   (camada da pelagem: tronco e pescoço, cabeça, orelhas, membros e cascos), com as articulações do
   esqueleto do mesmo Atlas. Unidades em centímetros; no Atlas, x corre da garupa para a cabeça,
   y para cima e z para o lado. Aqui se devolve a malha em repouso e, para cada vértice, os dois
   ossos que o movem. */

const cr = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); };
const norma = (s) => (s.length === 4 ? { p: [s[0], s[1], s[2]], u: s[3], d: s[3], w: s[3] } : { p: [s[0], s[1], s[2]], u: s[3], d: s[4], w: s[5] });
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mais = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* superfície por seções: uma curva suave pelos centros, e em cada passo um anel com raio para cima (u),
   para baixo (d) e para o lado (w). Devolve posições, triângulos e, por vértice, o centro do seu anel. */
function loft(raw, o = {}) {
  const st = raw.map(norma), m = st.length - 1, n = o.n || Math.max(10, m * 7), seg = o.seg || 18, e = o.e || 1, cap = o.cap || 'round';
  const S = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n * m, k = Math.min(Math.floor(f), m - 1), t = f - k;
    const a = st[Math.max(k - 1, 0)], b = st[k], c = st[k + 1], d = st[Math.min(k + 2, m)];
    S.push({ p: [0, 1, 2].map((q) => cr(a.p[q], b.p[q], c.p[q], d.p[q], t)), u: Math.max(cr(a.u, b.u, c.u, d.u, t), .05), d: Math.max(cr(a.d, b.d, c.d, d.d, t), .05), w: Math.max(cr(a.w, b.w, c.w, d.w, t), .05) });
  }
  const pos = [], eixo = [], idx = [], aneis = [];
  let antes = [0, 1, 0];
  const anel = (P, N, B, s, escala, centro) => {
    const ini = pos.length / 3;
    for (let j = 0; j < seg; j++) {
      const th = j / seg * Math.PI * 2; let cs = Math.cos(th), sn = Math.sin(th);
      if (e !== 1) { cs = Math.sign(cs) * Math.pow(Math.abs(cs), e); sn = Math.sign(sn) * Math.pow(Math.abs(sn), e); }
      const rn = (cs >= 0 ? s.u : s.d) * cs * escala, rb = s.w * sn * escala;
      pos.push(P[0] + N[0] * rn + B[0] * rb, P[1] + N[1] * rn + B[1] * rb, P[2] + N[2] * rn + B[2] * rb); eixo.push(...centro);
    }
    aneis.push(ini);
  };
  const ponta = (P, centro) => { const s = pos.length / 3; pos.push(...P); eixo.push(...centro); return s; };
  const Q = [];
  for (let i = 0; i <= n; i++) {
    const sm = o.smooth || 1, T = unit(sub(S[Math.min(i + sm, n)].p, S[Math.max(i - sm, 0)].p));
    let N = [-T[1], T[0], 0];
    if (N[0] * N[0] + N[1] * N[1] < 1e-4) N = antes.slice();
    N = unit(N);
    if (N[0] * antes[0] + N[1] * antes[1] + N[2] * antes[2] < 0 && i > 0 && Math.abs(T[2]) > .6) N = [-N[0], -N[1], -N[2]];
    antes = N; Q.push({ T, N, B: unit(cruz(T, N)) });
  }
  const capS = [.86, .6, .32], capO = [.2, .37, .46]; let a0, a1;
  if (cap === 'round') {
    const s0 = S[0], f0 = Q[0], R0 = (s0.u + s0.d + s0.w) / 3 * (o.capK || 1);
    a0 = ponta(mais(s0.p, f0.T, -R0 * .5), s0.p);
    for (let q = 2; q >= 0; q--) anel(mais(s0.p, f0.T, -R0 * capO[q]), f0.N, f0.B, s0, capS[q], s0.p);
  } else a0 = ponta(S[0].p, S[0].p);
  for (let i = 0; i <= n; i++) anel(S[i].p, Q[i].N, Q[i].B, S[i], 1, S[i].p);
  if (cap === 'round') {
    const s1 = S[n], f1 = Q[n], R1 = (s1.u + s1.d + s1.w) / 3 * (o.capK || 1);
    for (let q = 0; q < 3; q++) anel(mais(s1.p, f1.T, R1 * capO[q]), f1.N, f1.B, s1, capS[q], s1.p);
    a1 = ponta(mais(s1.p, f1.T, R1 * .5), s1.p);
  } else a1 = ponta(S[n].p, S[n].p);
  // Onde o caminho dobra para cima (do dorso para o pescoço), os anéis inclinam e os seus topos se amontoam no lado
  // de dentro da curva: o contorno ganha um degrau. Aqui os topos amontoados são redistribuídos numa curva suave
  // entre o último anel folgado antes do monte e o primeiro depois dele. Só no lado de cima, e só entre de e ate (x).
  if (o.desdobra) {
    const { de, ate } = o.desdobra, C = (r) => { const q = aneis[r] * 3; return [eixo[q], eixo[q + 1], eixo[q + 2]]; };
    const P = (r, j) => { const q = (aneis[r] + j) * 3; return [pos[q], pos[q + 1], pos[q + 2]]; };
    for (let j = 0; j < seg; j++) {
      if (Math.cos(j / seg * Math.PI * 2) <= 0.05) continue;
      const aperta = (r) => {
        const a = C(r), t = sub(C(r + 1), a), l = Math.hypot(t[0], t[1], t[2]); if (l < 1e-6 || a[0] < de || a[0] > ate) return false;
        const d = sub(P(r + 1, j), P(r, j)); return (d[0] * t[0] + d[1] * t[1] + d[2] * t[2]) / l < 0.5 * l;
      };
      for (let r = 1; r < aneis.length - 2; r++) {
        if (!aperta(r)) continue;
        let fim = r; while (fim < aneis.length - 3 && aperta(fim + 1)) fim++;
        const folga = Math.ceil((fim - r + 1) / 3); let i0 = Math.max(1, r - folga); const i1 = Math.min(aneis.length - 2, fim + 1 + folga);
        while (i0 < r && P(i0, j)[0] < de) i0++;
        const A = P(i0, j), B = P(i1, j), corda = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), ta = unit(sub(A, P(i0 - 1, j))), tb = unit(sub(P(i1 + 1, j), B));
        for (let q = i0 + 1; q < i1; q++) {
          const t = (q - i0) / (i1 - i0), t2 = t * t, t3 = t2 * t, q3 = (aneis[q] + j) * 3;
          for (let k = 0; k < 3; k++) pos[q3 + k] = (2 * t3 - 3 * t2 + 1) * A[k] + (t3 - 2 * t2 + t) * corda * ta[k] + (3 * t2 - 2 * t3) * B[k] + (t3 - t2) * corda * tb[k];
        }
        r = i1;
      }
    }
  }
  for (let r = 0; r < aneis.length - 1; r++) { const A = aneis[r], Bq = aneis[r + 1]; for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg; idx.push(A + j, Bq + j, A + j2, A + j2, Bq + j, Bq + j2); } }
  const pri = aneis[0], ult = aneis[aneis.length - 1];
  for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg; idx.push(a0, pri + j, pri + j2); idx.push(a1, ult + j2, ult + j); }
  return { pos, eixo, idx };
}
function cone(raio, alt, seg, transf, centro) {
  const pos = [], eixo = [], idx = [];
  for (let j = 0; j < seg; j++) { const th = j / seg * Math.PI * 2; pos.push(...transf([Math.cos(th) * raio, 0, Math.sin(th) * raio])); eixo.push(...centro); }
  pos.push(...transf([0, alt, 0])); eixo.push(...centro); pos.push(...transf([0, 0, 0])); eixo.push(...centro);
  for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg; idx.push(j, seg, j2, j, j2, seg + 1); }
  return { pos, eixo, idx };
}

/* ---- as medidas do Atlas (camada da pelagem) ---- */
const HP = [176, 185], HA = [.643, -.766], HN = [.766, .643];
const H = (s, d, z) => [HP[0] + HA[0] * s - HN[0] * d, HP[1] + HA[1] * s - HN[1] * d, z || 0];
const hs = (s, d, z, u, dn, w) => { const p = H(s, d, z); return [p[0], p[1], p[2], u, dn, w]; };
const TRONCO_S = [[3, 122, 0, 12, 14, 13], [12, 122, 0, 18, 22, 21], [28, 122, 0, 25, 24, 25], [42, 121, 0, 28, 26, 26], [58, 118, 0, 27.5, 26, 25.5], [75, 114, 0, 28, 28, 26], [92, 112, 0, 29.5, 30, 26], [108, 112, 0, 33, 31, 24.5], [120, 114, 0, 37, 33, 22], [137, 128, 0, 30, 28, 17], [150, 145, 0, 19.5, 18, 12], [161, 160, 0, 15, 13.5, 9.8], [169, 172, 0, 12, 11, 8.6], [174, 180, 0, 9.5, 9, 7.6]];
const CABECA_S = [hs(1, 7.5, 0, 7.5, 7.8, 7.5), hs(9, 12.2, 0, 12.2, 15.2, 10.1), hs(17, 12.6, 0, 12.6, 16.4, 9.6), hs(24, 10.8, 0, 10.8, 12.6, 8.0), hs(31, 8.4, 0, 8.4, 8.2, 6.4), hs(41, 6.5, 0, 6.5, 6.3, 5.4), hs(50, 5.9, 0, 5.9, 6.4, 5.8), hs(55.0, 4, 0, 4, 4.2, 4.6)];
const FORE = [[139, 120, 13.5, 17, 16, 9], [138.5, 102, 14, 20, 16, 9.6], [128, 86, 14.5, 9, 10, 6.5], [127, 72, 14.5, 7.5, 7.5, 5.8], [126, 58, 14.5, 5.5, 5.5, 4.6], [126, 46, 14.5, 5, 5, 4.8], [126, 40, 15, 3.7, 3.9, 3.6], [126, 26, 15, 3.2, 3.7, 3.3], [126, 18, 15, 4.4, 4.6, 4.3], [129, 12, 15, 3.4, 3.4, 3.5], [132, 8, 15, 4, 3.6, 4.2]];
const HIND = [[40, 128, 14, 14, 18, 10], [27, 112, 14, 20, 22, 11], [32, 96, 14.5, 18, 20, 10], [29, 82, 14.5, 9, 12, 7], [23.5, 70, 14.5, 7.5, 9.5, 5.6], [19, 61, 14.5, 6, 11.5, 4.8], [17.5, 53, 14.5, 5.2, 6.5, 4.6], [18.5, 44, 14.5, 3.9, 4.3, 3.7], [20, 30, 14.5, 3.4, 3.9, 3.4], [20.5, 19, 14.5, 4.5, 4.7, 4.3], [23.5, 12.5, 14.5, 3.3, 3.3, 3.3], [26.5, 8, 14.5, 4, 3.6, 4.2]];
const CASCO_A = [[132, 8.4, 15, 4.3, 3.8, 4.4], [133.5, 4, 15, 5.2, 4.3, 5.2], [134.6, .4, 15, 6.3, 4.9, 5.9]];
const CASCO_P = [[26.5, 8.4, 14.5, 4.3, 3.8, 4.4], [28, 4, 14.5, 5.1, 4.3, 5.1], [29, .4, 14.5, 6.1, 4.9, 5.7]];
export const CRINA_S = [[124.8, 148, 3.2], [133.8, 152, 3.2], [143.8, 158, 3.2], [153.8, 164.5, 3.2], [163.8, 172.5, 3.2], [171.5, 179.5, 3]];
export const TOPETE_S = [H(-1, -1.2, 0), H(4, -.9, 0), H(10, -.6, 0)];
export const CAUDA_S = [[10, 134], [2, 126], [-2, 112], [-5, 92], [-6, 72], [-6, 54], [-5, 40]];

/* ---- o esqueleto: ossos e os pontos em torno dos quais giram (x, y do Atlas) ---- */
export const OSSO = { PELVE: 0, TRONCO: 1, PESC1: 2, PESC2: 3, CABECA: 4, A_BRACO: 5, A_ANTE: 6, A_CANELA: 7, A_DIGITO: 8, P_COXA: 13, P_PERNA: 14, P_CANELA: 15, P_DIGITO: 16 };
export const N_OSSOS = 21;   // 5 do eixo, 4 por membro; o membro do outro lado soma 4 (anterior) ou 4 (posterior)
export const LADO2 = 4;      // deslocamento do índice do osso para o membro do lado oposto
export const J = {
  quadril: [22, 118], lombo: [48, 128], pesc1: [137, 122], pesc2: [155, 151], nuca: [173, 178],
  espadua: [136, 124], cotovelo: [125, 86], joelho: [126, 43.5], boletoA: [126, 18.5], soloA: [134.6, .4],
  soldra: [39, 89], jarrete: [17, 50], boletoP: [20.4, 18.8], soloP: [29, .4],
  asa: [128, 141, 9.5], sabugo: [10, 134],
};
const pesoEixo = (ax) => (ax < 62 ? [OSSO.PELVE, OSSO.TRONCO, ss(38, 62, ax)] : ax < 147 ? [OSSO.TRONCO, OSSO.PESC1, ss(124, 146, ax)] : ax < 166 ? [OSSO.PESC1, OSSO.PESC2, ss(148, 162, ax)] : [OSSO.PESC2, OSSO.CABECA, ss(168, 177, ax)]);
const pesoAnterior = (ay) => (ay > 92 ? [OSSO.TRONCO, OSSO.A_BRACO, ss(122, 96, ay)] : ay > 48 ? [OSSO.A_BRACO, OSSO.A_ANTE, ss(92, 80, ay)] : ay > 22 ? [OSSO.A_ANTE, OSSO.A_CANELA, ss(48, 39, ay)] : [OSSO.A_CANELA, OSSO.A_DIGITO, ss(22, 15, ay)]);
const pesoPosterior = (ay) => (ay > 96 ? [OSSO.PELVE, OSSO.P_COXA, ss(130, 104, ay)] : ay > 56 ? [OSSO.P_COXA, OSSO.P_PERNA, ss(96, 82, ay)] : ay > 22.5 ? [OSSO.P_PERNA, OSSO.P_CANELA, ss(56, 45, ay)] : [OSSO.P_CANELA, OSSO.P_DIGITO, ss(22.5, 15.5, ay)]);
export { pesoEixo };

/* Monta a malha. Devolve posições em repouso no Atlas (ax, ay, az), triângulos, ossos e pesos por vértice
   e, por triângulo, quanto de ponto ele pede (a cabeça e as pernas pedem mais que o tronco). */
/* O ponto (x, y, z do Atlas, em repouso) está dentro do tronco? Usado para não pôr pontos de ouro
   na parte da espádua e da coxa que fica por dentro do corpo. Aproximação por fatias verticais. */
export function dentroDoTronco(x, y, z, folga = .93) {
  const S = TRONCO_S; if (x <= S[0][0] || x >= S[S.length - 1][0]) return false;
  let k = 0; while (k < S.length - 2 && x > S[k + 1][0]) k++;
  const a = S[k], b = S[k + 1], t = (x - a[0]) / (b[0] - a[0]), m = (q) => a[q] + (b[q] - a[q]) * t;
  const dy = y - m(1), r = (dy >= 0 ? m(3) : m(4)) * folga, w = m(5) * folga, e = 2 / .84;
  return Math.pow(Math.abs(dy) / r, e) + Math.pow(Math.abs(z) / w, e) < 1;
}
/* Quanto o ponto está para fora do tronco: 1 na superfície, maior para fora. Fora do comprimento do tronco, 9. */
export function foraDoTronco(x, y, z) {
  const S = TRONCO_S; if (x <= S[0][0] || x >= S[S.length - 1][0]) return 9;
  let k = 0; while (k < S.length - 2 && x > S[k + 1][0]) k++;
  const a = S[k], b = S[k + 1], t = (x - a[0]) / (b[0] - a[0]), m = (q) => a[q] + (b[q] - a[q]) * t;
  const dy = y - m(1), r = dy >= 0 ? m(3) : m(4), e = 2 / .84;
  return Math.pow(Math.pow(Math.abs(dy) / r, e) + Math.pow(Math.abs(z) / m(5), e), 1 / e);
}

export function construir() {
  const pos = [], idx = [], oa = [], ob = [], wb = [], dens = [], parte = [];
  const junta = (g, peso, densidade, espelha, nome) => {
    for (const lado of espelha ? [1, -1] : [1]) {
      const base = pos.length / 3, nV = g.pos.length / 3;
      for (let v = 0; v < nV; v++) {
        pos.push(g.pos[v * 3], g.pos[v * 3 + 1], g.pos[v * 3 + 2] * lado);
        let [A, B, w] = peso([g.eixo[v * 3], g.eixo[v * 3 + 1], g.eixo[v * 3 + 2]]);
        if (lado < 0) { if (A >= OSSO.A_BRACO) A += LADO2; if (B >= OSSO.A_BRACO) B += LADO2; }
        oa.push(A); ob.push(B); wb.push(w);
      }
      // volume com sinal: decide para que lado os triângulos olham, para a normal sair para fora
      let vol = 0; const P = (i) => [pos[(base + i) * 3], pos[(base + i) * 3 + 1], pos[(base + i) * 3 + 2]];
      for (let t = 0; t < g.idx.length; t += 3) { const a = P(g.idx[t]), b = P(g.idx[t + 1]), c = P(g.idx[t + 2]); vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
      // depois da troca de eixos (x do motor = z do Atlas) a orientação inverte: aqui se quer volume negativo
      const vira = vol > 0;
      for (let t = 0; t < g.idx.length; t += 3) { idx.push(base + g.idx[t], base + g.idx[vira ? t + 2 : t + 1], base + g.idx[vira ? t + 1 : t + 2]); dens.push(densidade); parte.push(nome); }
    }
  };
  junta(loft(TRONCO_S, { n: 78, seg: 28, e: .84, smooth: 9, desdobra: { de: 98, ate: 150 } }), (c) => pesoEixo(c[0]), 1, false, 'tronco');
  junta(loft(CABECA_S, { n: 40, seg: 24, e: .86 }), () => [OSSO.CABECA, OSSO.CABECA, 0], 2.1, false, 'cabeca');
  { // orelha: cone achatado, inclinado para a frente e de leve para dentro
    const ry = .5, rz = -.16, rx = .07, c1 = Math.cos(ry), s1 = Math.sin(ry), c2 = Math.cos(rz), s2 = Math.sin(rz), c3 = Math.cos(rx), s3 = Math.sin(rx);
    const T = (p) => { let [x, y, z] = [p[0], p[1], p[2] * .55]; [x, z] = [x * c1 + z * s1, -x * s1 + z * c1]; [x, y] = [x * c2 - y * s2, x * s2 + y * c2]; [y, z] = [y * c3 - z * s3, y * s3 + z * c3]; return [x + 174.2, y + 184.2, z + 5.3]; };
    junta(cone(2.9, 15.5, 12, T, [174, 184, 5]), () => [OSSO.CABECA, OSSO.CABECA, 0], 4, true, 'orelha');
  }
  junta(loft(FORE, { n: 52, seg: 18, smooth: 3 }), (c) => pesoAnterior(c[1]), 1.5, true, 'anterior');
  junta(loft(HIND, { n: 58, seg: 18, smooth: 4 }), (c) => pesoPosterior(c[1]), 1.4, true, 'posterior');
  junta(loft(CASCO_A, { n: 6, seg: 16, cap: 'flat' }), () => [OSSO.A_DIGITO, OSSO.A_DIGITO, 0], 2.4, true, 'casco');
  junta(loft(CASCO_P, { n: 6, seg: 16, cap: 'flat' }), () => [OSSO.P_DIGITO, OSSO.P_DIGITO, 0], 2.4, true, 'casco');
  return { nV: pos.length / 3, pos: Float32Array.from(pos), idx: Uint16Array.from(idx), oa: Uint8Array.from(oa), ob: Uint8Array.from(ob), wb: Float32Array.from(wb), dens: Float32Array.from(dens), parte };
}
