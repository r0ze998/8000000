/** 文字から決まる32ビットの数。同じ文字からは、いつも同じ数になる */
export const hash = (text: string): number => {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  }
  // 1文字違いでも並びが大きく変わるようにかき混ぜる
  value ^= value >>> 15;
  value = Math.imul(value, 2246822507);
  value ^= value >>> 13;
  return value >>> 0;
};
