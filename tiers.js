"use strict";

/* ===== 등급(티어) 시스템 =====
 * 브론즈 → 실버 → 골드 → 플래티넘 → 에메랄드 → 다이아 → 마스터
 * 각 등급은 III → II → I 순으로 승급하며, 구간마다 코인 기준이 2배씩 증가한다.
 *   브론즈 III=100, II=200, I=400
 *   실버   III=500, ...  (골드 3000 / 플래티넘 15000 / 에메랄드 90000 / 다이아 500000 / 마스터 3000000)
 */
const TIER_META = [
  { ko: "브론즈", en: "Bronze", base: 100, color: "#e0965a", color2: "#8a5a2b" },
  { ko: "실버", en: "Silver", base: 500, color: "#d6dcec", color2: "#98a2ba" },
  { ko: "골드", en: "Gold", base: 3000, color: "#ffd24d", color2: "#e0a020" },
  { ko: "플래티넘", en: "Platinum", base: 15000, color: "#8ef0f0", color2: "#3fb5b5" },
  { ko: "에메랄드", en: "Emerald", base: 90000, color: "#5fe89a", color2: "#25a35c" },
  { ko: "다이아", en: "Diamond", base: 500000, color: "#8cc8ff", color2: "#4a86e8" },
  { ko: "마스터", en: "Master", base: 3000000, color: "#ff9dbd", color2: "#e0447e" },
];

const ROMAN = ["III", "II", "I"]; // 등급 내 낮은 → 높은 순

// 전체 랭크를 코인 기준 오름차순으로 펼친다.
const RANKS = [];
TIER_META.forEach((t, ti) => {
  ROMAN.forEach((roman, si) => {
    RANKS.push({
      tierIndex: ti,
      ko: t.ko,
      en: t.en,
      roman,
      threshold: t.base * Math.pow(2, si), // III=base, II=base*2, I=base*4
      color: t.color,
      color2: t.color2,
      label: `${t.ko} ${roman}`,
    });
  });
});

// 코인 수 → 현재 등급 (다음 등급 정보 포함)
function getTier(coins) {
  let cur = RANKS[0];
  for (const r of RANKS) {
    if (coins >= r.threshold) cur = r;
    else break;
  }
  const idx = RANKS.indexOf(cur);
  return Object.assign({}, cur, { next: RANKS[idx + 1] || null });
}

// 등급 배지용 그라디언트
function tierGradient(ko) {
  const t = TIER_META.find((x) => x.ko === ko) || TIER_META[0];
  return `linear-gradient(135deg, ${t.color}, ${t.color2})`;
}
