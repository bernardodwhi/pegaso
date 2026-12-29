/* Pégaso: o mesmo desenho em Canvas 2D, parado. Serve de reserva onde não há WebGL.
   O corpo é pintado por grupos, de trás para a frente: cada grupo tapa o que fica atrás dele com a cor do fundo e
   recebe o seu contorno (as arestas entre um triângulo que olha para a câmera e um que não olha). Os fios vão por cima.
   cam = { R, alvo, D, cx, cy, s } */
const FUNDO = '#0B0D10', TRACO = 'rgba(230,223,212,', OURO = '#C9A433', CHAMP = '#F5DB99';

/* as arestas de cada grupo, com os dois triângulos que as partilham: montadas uma vez */
function arestas(E) {
  const { idx, triGrupo, GRUPOS } = E.malha, nT = idx.length / 3, mapa = new Map(), porGrupo = GRUPOS.map(() => []);
  for (let t = 0; t < nT; t++) for (let q = 0; q < 3; q++) {
    const a = idx[t * 3 + q], b = idx[t * 3 + (q + 1) % 3], chave = triGrupo[t] * 4294967296 + Math.min(a, b) * 65536 + Math.max(a, b), e = mapa.get(chave);
    if (e) e[3] = t; else { const n = [a, b, t, -1]; mapa.set(chave, n); porGrupo[triGrupo[t]].push(n); }
  }
  const tris = GRUPOS.map(() => []); for (let t = 0; t < nT; t++) tris[triGrupo[t]].push(t);
  return { porGrupo, tris };
}

export function desenhar(ctx, E, cam) {
  const { idx, nMalha, triCasco, GRUPOS } = E.malha, { R, alvo, D, s } = cam, V = E.V;
  const A = E._arestas || (E._arestas = arestas(E));
  const X = E._x || (E._x = new Float32Array(nMalha)), Y = E._y || (E._y = new Float32Array(nMalha));
  for (let v = 0; v < nMalha; v++) {
    const o = v * 3, x = V[o] - alvo[0], y = V[o + 1] - alvo[1], z = V[o + 2] - alvo[2], k = D / (D - (R[2] * x + R[5] * y + R[8] * z));
    X[v] = cam.cx + (R[0] * x + R[3] * y + R[6] * z) * k * s; Y[v] = cam.cy - (R[1] * x + R[4] * y + R[7] * z) * k * s;
  }
  const nT = idx.length / 3, frente = E._frente || (E._frente = new Uint8Array(nT));
  for (let t = 0; t < nT; t++) { const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2]; frente[t] = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]) < 0 ? 1 : 0; }
  // a maioria dos triângulos de um corpo fechado visto de fora divide-se meio a meio; o sinal certo é o que a normal confirma
  { let certo = 0, n = 0; for (let t = 0; t < nT; t += 7) { const o = idx[t * 3] * 3, vz = R[2] * E.VN[o] + R[5] * E.VN[o + 1] + R[8] * E.VN[o + 2]; if (Math.abs(vz) > 0.3) { n++; if ((vz > 0) === (frente[t] === 1)) certo++; } } if (certo * 2 < n) for (let t = 0; t < nT; t++) frente[t] ^= 1; }
  const perto = R[2] > 0 ? '+' : '-', longe = perto === '+' ? '-' : '+';   // o lado do animal que está mais perto da câmera
  const fios = (faixa, alfa) => {
    const L = E.linhas, pos = E.pos, luz = E.luz, [a, b] = E.faixas[faixa];
    ctx.lineWidth = 0.8;
    for (let balde = 0; balde < 4; balde++) {
      ctx.strokeStyle = TRACO + (0.22 + balde * 0.2) * alfa + ')'; ctx.beginPath();
      for (let j = a; j < b; j += 2) {
        const l = luz[L[j]]; if (l <= 0.02 || Math.min(3, Math.floor(l * 4)) !== balde) continue;
        for (const q of [0, 1]) {
          const o = L[j + q] * 3, x = pos[o] - alvo[0], y = pos[o + 1] - alvo[1], z = pos[o + 2] - alvo[2], k = D / (D - (R[2] * x + R[5] * y + R[8] * z));
          const px = cam.cx + (R[0] * x + R[3] * y + R[6] * z) * k * s, py = cam.cy - (R[1] * x + R[4] * y + R[7] * z) * k * s;
          if (q) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
      }
      ctx.stroke();
    }
  };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  fios(perto === '+' ? 'asaD' : 'asaE', 0.7);   // a asa de trás, antes do corpo
  for (const nome of ['orelha' + longe, 'posterior' + longe, 'anterior' + longe, 'tronco', 'cabeca', 'orelha' + perto, 'posterior' + perto, 'anterior' + perto]) {
    const g = GRUPOS.indexOf(nome);
    ctx.beginPath();
    for (const t of A.tris[g]) if (frente[t]) { const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2]; ctx.moveTo(X[a], Y[a]); ctx.lineTo(X[b], Y[b]); ctx.lineTo(X[c], Y[c]); ctx.closePath(); }
    ctx.fillStyle = FUNDO; ctx.strokeStyle = FUNDO; ctx.lineWidth = 0.6; ctx.fill(); ctx.stroke();
    // os cascos em apoio, em ouro
    ctx.beginPath(); let ouro = false;
    for (const t of A.tris[g]) if (frente[t] && triCasco[t] >= 0 && E.vOuro[idx[t * 3]] > 0.5) { const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2]; ctx.moveTo(X[a], Y[a]); ctx.lineTo(X[b], Y[b]); ctx.lineTo(X[c], Y[c]); ctx.closePath(); ouro = true; }
    if (ouro) { ctx.fillStyle = OURO; ctx.strokeStyle = OURO; ctx.fill(); ctx.stroke(); }
    // o contorno
    for (const dourado of [false, true]) {
      ctx.beginPath();
      for (const e of A.porGrupo[g]) {
        if (e[3] < 0 || frente[e[2]] === frente[e[3]]) continue;
        const noOuro = triCasco[e[2]] >= 0 && E.vOuro[e[0]] > 0.5;
        if (noOuro !== dourado || (!noOuro && E.vFora[e[0]] + E.vFora[e[1]] < 1)) continue;
        ctx.moveTo(X[e[0]], Y[e[0]]); ctx.lineTo(X[e[1]], Y[e[1]]);
      }
      ctx.strokeStyle = dourado ? CHAMP : TRACO + '0.92)'; ctx.lineWidth = 1.15; ctx.stroke();
    }
  }
  fios('cauda', 1); fios('crina', 1);
  fios(perto === '+' ? 'asaE' : 'asaD', 1);
}
