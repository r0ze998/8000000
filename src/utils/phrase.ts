// 見出しの問いを、読む切れ目で折り返すための分け方。
// 日本語はどこでも折り返せてしまい、「助けられました／か」のように一字だけ残るので、ひらがなから漢字へ移るところと読点で分ける

const isKana = (char: string) => /[ぁ-んー]/.test(char);
const isContent = (char: string) => /[一-龠々ァ-ヶ0-9A-Za-z「]/.test(char);

/** 分けてはいけない続き。左の形で終わり、右の字で始まるとき */
const JOINED: Array<[left: RegExp, right: RegExp]> = [
  // 「お礼」「ご飯」のように、頭につくもの
  [/(^|[^ぁ-ん])[おご]$/, /./],
  [/お$/, /礼/],
  [/当たり$/, /前/],
  [/変わり$/, /目/],
  [/思い$/, /出/],
  [/落ち$/, /着/],
  [/ひと$/, /[息言]/],
  [/もう$/, /[一少]/],
  [/ほっと$/, /./]
];
/** ひらがなどうしの続きなので、形だけでは分けられないところ */
const SPLITS = ['だれに|', 'だれと|', 'だれが|', 'だれかに|', 'だれのために|', 'どこに|', 'どんな|', 'なにを|', 'ひとつだけ|', 'はじめて|', 'いちばん|', 'うれしかった|', 'どう|あって', 'まだ|', 'もう|', '|ものは', '|ことは', '|ことは、', '|お礼は、', '涼しさを|', 'かえって|'];

const splitKana = (text: string): string[] =>
  SPLITS.reduce(
    (parts, rule) => {
      const [left = '', right = ''] = rule.split('|');
      return parts.flatMap(part => {
        // 左が空なら、終わりの「ものは」などの前で分ける
        const at = left ? part.indexOf(left + right) : part.length - right.length;
        if (!left && (at < 3 || !part.endsWith(right))) return [part];
        const cut = at + left.length;
        // 後ろに3字以上残るときだけ分ける
        return at < 0 || (left && at > 0 && isKana(part.charAt(at - 1))) || part.length - cut < 3 ? [part] : [part.slice(0, cut), part.slice(cut)];
      });
    },
    [text]
  );

export const splitPhrase = (text: string): string[] => {
  const parts: string[] = [];
  let part = '';
  Array.from(text).forEach((char, i, all) => {
    const before = all[i - 1] ?? '';
    const isTurn = isKana(before) && isContent(char) && !JOINED.some(([left, right]) => left.test(part) && right.test(char));
    if (part && (/[、。]/.test(before) || isTurn)) {
      parts.push(part);
      part = '';
    }
    part += char;
  });
  return [...parts, part].flatMap(splitKana);
};
