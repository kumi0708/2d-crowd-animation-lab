// 群衆の「揃い具合」を目で見るための計測パネル
const BG = '#17132a', GRID = '#2e2650', DIM = '#9a90c8', TXT = '#e8e4ff';
export const FONT = '"DotGothic16", "Hiragino Kaku Gothic ProN", monospace';

/**
 * groups = [{ color, name, stats: { points: [{x, phase, frame}], r, angle }, hist: { r: [], sw: [] } }]
 */
export function drawMeters(ctx, w, h, groups, tr, layout) {
  ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
  const cols = layout === 'narrow' ? 2 : 5, rows = Math.ceil(5 / cols), pad = 12;
  const cw = (w - pad * (cols + 1)) / cols, ch = (h - pad * (rows + 1)) / rows;
  const cell = (i) => {
    const x = pad + (i % cols) * (cw + pad), y = pad + Math.floor(i / cols) * (ch + pad);
    ctx.fillStyle = DIM; ctx.font = `13px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    return { x, y: y + 22, w: cw, h: ch - 22, title: (s) => { ctx.fillStyle = DIM; ctx.fillText(s, x, y); } };
  };
  const base = (c) => { ctx.strokeStyle = GRID; ctx.lineWidth = 1; ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1); };
  const n = groups.length;

  { // 1. 位相リング: 円周上の位置 = ループのどこにいるか。矢印の長さ = R
    const c = cell(0); c.title(tr('mRing'));
    groups.forEach((g, i) => {
      const cx = c.x + (c.w * (i + 0.5)) / n, cy = c.y + c.h / 2 - 4, R = Math.min(c.w / n, c.h) / 2 - 14;
      ctx.strokeStyle = GRID; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
      ctx.fillStyle = g.color; ctx.globalAlpha = 0.6;
      for (const p of g.stats.points) { const a = p.phase * Math.PI * 2 - Math.PI / 2; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, 3.2, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      const a = g.stats.angle - Math.PI / 2, q = R * (g.stats.r ?? 0);
      ctx.strokeStyle = TXT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = `14px ${FONT}`; ctx.fillStyle = g.color;
      ctx.fillText(`R=${g.stats.r === null ? '--' : g.stats.r.toFixed(2)}`, cx, c.y + c.h - 1);
    });
  }
  { // 2. x → 位相。SAME は横一直線、RANDOM は雲、WAVE は斜めの縞になる
    const c = cell(1); c.title(tr('mScatter')); base(c);
    for (const g of groups) { ctx.fillStyle = g.color; for (const p of g.stats.points) { ctx.beginPath(); ctx.arc(c.x + 4 + (Math.max(0, Math.min(480, p.x)) / 480) * (c.w - 8), c.y + 4 + (1 - p.phase) * (c.h - 8), 2.6, 0, 7); ctx.fill(); } }
  }
  { // 3. コマの使用率
    const c = cell(2); c.title(tr('mHist')); base(c);
    groups.forEach((g, i) => {
      const H = new Array(20).fill(0); g.stats.points.forEach((p) => H[p.frame]++);
      const total = Math.max(1, g.stats.points.length), top = Math.max(1, ...H), bh = (c.h - 8) / n, y0 = c.y + 4 + bh * (i + 1), bw = (c.w - 8) / 20;
      ctx.fillStyle = g.color;
      H.forEach((v, k) => { const q = (v / top) * (bh - 24); ctx.fillRect(c.x + 4 + k * bw + 1, y0 - q, bw - 2, q); });
      // 縦軸は群ごとに最大値へ合わせ、その最大値を % で添える
      ctx.font = `12px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText(`max ${Math.round((top / total) * 100)}%`, c.x + c.w - 6, y0 - bh + 3);
    });
  }
  { // 4. 1 tick ごとの切り替わり数
    const c = cell(3); c.title(tr('mSwitch')); base(c);
    groups.forEach((g, i) => {
      const bh = (c.h - 8) / n, y0 = c.y + 4 + bh * (i + 1), sw = g.hist.sw.slice(-90), total = Math.max(1, g.stats.points.length), bw = (c.w - 8) / 90;
      ctx.fillStyle = g.color;
      sw.forEach((v, k) => { const q = Math.min(1, v / total) * (bh - 6); ctx.fillRect(c.x + 4 + k * bw, y0 - q, Math.max(1, bw - 0.6), q); });
    });
  }
  { // 5. R の推移（直近 12 秒）
    const c = cell(4); c.title(tr('mSync')); base(c);
    ctx.fillStyle = DIM; ctx.font = `11px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('1', c.x + 4, c.y + 3); ctx.textBaseline = 'bottom'; ctx.fillText('0', c.x + 4, c.y + c.h - 2);
    for (const g of groups) {
      ctx.strokeStyle = g.color; ctx.lineWidth = 2.5; ctx.beginPath();
      let pen = false;
      g.hist.r.forEach((v, k) => { if (v === null) { pen = false; return; } const X = c.x + 16 + (k / 239) * (c.w - 20), Y = c.y + 5 + (1 - v) * (c.h - 10); pen ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); pen = true; });
      ctx.stroke();
    }
  }
}
