/* Pégaso, estudo: o mesmo desenho em Canvas 2D. Serve de reserva onde não há WebGL
   e de prova fora do navegador. cam = { R, alvo, D, cx, cy, s, apaga, dpr, maxPonto } */
import { PERTO, luzDoPonto } from './nucleo.js';

const BRONZE = [140, 106, 47], OURO = [201, 162, 39], CHAMP = [230, 200, 122];
const TONS = 24, PALETA = [];
for (let i = 0; i < TONS; i++) for (let j = 0; j < TONS; j++) {
  const k = i / (TONS - 1), b = j / (TONS - 1);
  const c = [0, 1, 2].map((q) => { const m = BRONZE[q] + (OURO[q] - BRONZE[q]) * Math.min(1, k * 1.2); return Math.round(m + (CHAMP[q] - m) * Math.min(1, b * 0.9 + k * k * 0.3)); });
  PALETA.push(`rgb(${c[0]},${c[1]},${c[2]})`);
}

const NEUTRA = []; for (let i = 0; i < TONS; i++) { const k = 0.55 + 0.45 * i / (TONS - 1); NEUTRA.push(`rgb(${Math.round(204 * k)},${Math.round(200 * k)},${Math.round(191 * k)})`); }

export function desenhar(ctx, E, cam) {
  const { pos, nor, tam, tipo, luz, N } = E, { R, alvo, D } = cam, dpr = cam.dpr || 1, maxP = cam.maxPonto || 99;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < N; i++) {
    const o = i * 3, x = pos[o] - alvo[0], y = pos[o + 1] - alvo[1], z = pos[o + 2] - alvo[2];
    const vz = R[2] * x + R[5] * y + R[8] * z, w = D - vz;
    if (w < PERTO[0]) continue;
    const vx = R[0] * x + R[3] * y + R[6] * z, vy = R[1] * x + R[4] * y + R[7] * z;
    const nx = R[0] * nor[o] + R[3] * nor[o + 1] + R[6] * nor[o + 2], ny = R[1] * nor[o] + R[4] * nor[o + 1] + R[7] * nor[o + 2], nz = R[2] * nor[o] + R[5] * nor[o + 1] + R[8] * nor[o + 2];
    const [I, chave, borda] = luzDoPonto(nx, ny, nz, tipo[i]);
    const fundo = Math.min(1.1, Math.max(0.45, 0.78 + vz / 420)), perto = Math.min(1, (w - PERTO[0]) / (PERTO[1] - PERTO[0]));
    const a = Math.min(1, I * luz[i]) * fundo * perto * (cam.apaga ?? 1) * 0.9;
    if (a < 0.02) continue;
    const k = D / w;
    const d = Math.min(maxP, Math.max(0.9, tam[i] * cam.s * 1.15 * k * (0.85 + 0.5 * borda))) * dpr;
    ctx.globalAlpha = a;
    ctx.fillStyle = (cam.neutro || 0) > 0.5 ? NEUTRA[Math.min(TONS - 1, Math.round(Math.min(1, chave + borda * 0.6) * (TONS - 1)))] : PALETA[Math.min(TONS - 1, Math.round(chave * (TONS - 1))) * TONS + Math.min(TONS - 1, Math.round(borda * (TONS - 1)))];
    const X = (cam.cx + vx * k * cam.s) * dpr, Y = (cam.cy - vy * k * cam.s) * dpr;
    if (d < 2.2) ctx.fillRect(X - d / 2, Y - d / 2, d, d);
    else { ctx.beginPath(); ctx.arc(X, Y, d / 2, 0, 6.2832); ctx.fill(); }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
