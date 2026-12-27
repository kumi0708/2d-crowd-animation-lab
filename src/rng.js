// 決定論的な疑似乱数（mulberry32）。Math.random() はリプレイで再現できないので使わない
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 整数座標ハッシュ（0〜1）
export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// 「シード + 個体 ID」から個体専用の乱数列を作る。
// 個体の生成順や数が変わっても、同じ ID は必ず同じ開始位置になる
export function actorRng(seed, id) {
  return mulberry32((Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul((id | 0) + 1, 0x85ebca6b)) >>> 0);
}
