// ガレージの絵（乗り物とタコメーター）。計算は plan.js の journey。
// 色は CSS の変数（.vb 車体・.vg 窓・.vw タイヤ・.vh ホイール・.vl 線）で塗る。

const wheel = (cx, r) => `<circle class="vw" cx="${cx}" cy="${70 - r}" r="${r}"/><circle class="vh" cx="${cx}" cy="${70 - r}" r="${(r * 0.42).toFixed(1)}"/>`;

// 横から見た乗り物。viewBox は 0 0 160 80、地面は y=70
const SHAPES = {
  tricycle: () => `
    <path class="vl" d="M45 58 L108 52 M108 52 L102 26 M96 24 L112 22 M62 54 L70 40" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect class="vb" x="58" y="34" width="22" height="7" rx="3"/>
    ${wheel(45, 11)}${wheel(108, 17)}`,
  bicycle: () => `
    <path class="vl" d="M40 52 L78 52 L66 30 Z M66 30 L106 30 L78 52 M106 30 L120 52 M106 30 L106 20" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <path class="vl" d="M58 26 L72 26 M100 20 L114 18" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${wheel(40, 18)}${wheel(120, 18)}`,
  scooter: () => `
    <path class="vb" d="M28 58 L62 58 L70 46 L104 46 L112 28 L120 28 L134 58 L136 62 L28 62 Z"/>
    <rect class="vg" x="44" y="38" width="32" height="8" rx="4"/>
    <path class="vl" d="M114 28 L110 12 M102 12 L118 10" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${wheel(44, 12)}${wheel(124, 12)}`,
  kei: () => `
    <path class="vb" d="M20 62 L20 30 Q22 16 40 16 L102 16 Q116 16 128 34 L140 38 Q148 40 148 50 L148 62 Z"/>
    <path class="vg" d="M30 22 L62 22 L62 36 L30 36 Z M68 22 L100 22 Q110 22 118 36 L68 36 Z"/>
    ${wheel(46, 13)}${wheel(122, 13)}`,
  compact: () => `
    <path class="vb" d="M16 62 L16 44 Q18 36 32 34 L54 20 L100 20 Q112 20 124 34 L144 38 Q152 40 152 50 L152 62 Z"/>
    <path class="vg" d="M38 34 L57 24 L76 24 L76 34 Z M82 24 L100 24 Q108 24 116 34 L82 34 Z"/>
    ${wheel(44, 13)}${wheel(126, 13)}`,
  sedan: () => `
    <path class="vb" d="M10 62 L10 46 Q12 40 28 38 L52 24 L98 24 L120 38 L148 40 Q156 42 156 52 L156 62 Z"/>
    <path class="vg" d="M34 38 L54 28 L74 28 L74 38 Z M80 28 L96 28 L112 38 L80 38 Z"/>
    ${wheel(42, 13)}${wheel(128, 13)}`,
  sports: () => `
    <path class="vb" d="M8 62 L8 52 Q10 46 30 44 L60 32 L96 30 L124 42 L150 46 Q158 48 158 56 L158 62 Z"/>
    <path class="vg" d="M50 42 L64 35 L94 34 L112 42 Z"/>
    <rect class="vl" x="6" y="40" width="12" height="3" rx="1"/>
    ${wheel(40, 12)}${wheel(130, 12)}`,
  super: () => `
    <path class="vb" d="M6 62 L6 54 Q8 50 26 48 L66 34 L92 32 L128 46 L156 50 Q160 52 158 62 Z"/>
    <path class="vg" d="M60 44 L72 37 L92 36 L112 44 Z"/>
    <path class="vl" d="M4 46 L22 46 L20 50" stroke-width="3" fill="none"/>
    ${wheel(40, 12)}${wheel(132, 12)}`,
  racing: () => `
    <path class="vb" d="M16 60 L40 54 L60 46 L98 44 L122 52 L152 54 L152 60 Z"/>
    <rect class="vb" x="8" y="30" width="20" height="5" rx="1"/><rect class="vl" x="16" y="35" width="3" height="18"/>
    <rect class="vb" x="138" y="58" width="20" height="4" rx="1"/>
    <circle class="vg" cx="80" cy="41" r="6"/>
    ${wheel(36, 14)}${wheel(132, 13)}`
};

/** 乗り物の絵。weak=元気がない（ガス欠） locked=まだ持っていない（影だけ） */
export function vehicleSvg(key, { weak = false, locked = false, size = '' } = {}) {
  const shape = (SHAPES[key] || SHAPES.tricycle)();
  return `<svg class="veh ${size}${weak ? ' weak' : ''}${locked ? ' locked' : ''}" viewBox="0 0 160 80" role="img" aria-hidden="true">${shape}</svg>`;
}

// 回転数の上限とレッドゾーン（ユーザーの指示で上限 11,000rpm）
export const RPM_MAX = 11000, RPM_RED = 9000, RPM_STEP = 250;
/** 回転数（rpm）。連続1日ごとに250rpm上がり、32日連続でレッドゾーン、40日で上限。できなかった日はアイドリング */
export const rpmOf = (streak, miss) => (miss > 0 ? 800 : Math.min(RPM_MAX, 1000 + streak * RPM_STEP));
/** レッドゾーン・上限に届く連続日数 */
export const daysToRed = Math.ceil((RPM_RED - 1000) / RPM_STEP), daysToMax = Math.ceil((RPM_MAX - 1000) / RPM_STEP);

/** タコメーター（半円のメーター） */
export function tachoSvg(rpm) {
  const cx = 60, cy = 60, r = 48;
  const pt = (v, rr = r) => { const a = Math.PI * (1 + v / RPM_MAX); return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; };
  const arc = (v1, v2) => { const [x1, y1] = pt(v1), [x2, y2] = pt(v2); return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
  const ticks = [...Array(RPM_MAX / 1000 + 1).keys()].map(k => { const [x1, y1] = pt(k * 1000, r - 2), [x2, y2] = pt(k * 1000, r - 9), [tx, ty] = pt(k * 1000, r - 17); return `<line class="tc-tick" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/><text class="tc-num" x="${tx.toFixed(1)}" y="${(ty + 3).toFixed(1)}" text-anchor="middle">${k}</text>`; }).join('');
  const [nx, ny] = pt(Math.max(0, Math.min(RPM_MAX, rpm)), r - 6);
  return `<svg class="tacho" viewBox="0 0 120 70" role="img" aria-label="回転数 ${rpm} rpm">
    <path class="tc-arc" d="${arc(0, RPM_RED)}"/><path class="tc-red" d="${arc(RPM_RED, RPM_MAX)}"/>
    ${ticks}
    <line class="tc-needle" x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}"/><circle class="tc-hub" cx="${cx}" cy="${cy}" r="4"/>
    <text class="tc-unit" x="${cx}" y="${cy - 14}" text-anchor="middle">×1000rpm</text>
  </svg>`;
}
