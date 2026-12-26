/** 契約のブロックを、専門用語なしの一文に直す */
import { address, type BlockId, type Contract, type Kind } from '../engine';

export const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
export const cr = (n: number) => Math.round(n).toLocaleString('ja-JP');
export const signed = (n: number) => (Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : '±') + cr(Math.abs(n));
const range = (c: Contract) => (c.entry.min === c.entry.max ? cr(c.entry.max) : `${cr(c.entry.min)}〜${cr(c.entry.max)}`);

export const BLOCKS: { id: BlockId; name: string }[] = [
  { id: 'entry', name: '参加費' }, { id: 'condition', name: '条件' }, { id: 'payout', name: '配当' },
  { id: 'debt', name: '貸出' }, { id: 'collateral', name: '担保' }, { id: 'crossPlot', name: '他区画参照' }, { id: 'call', name: '組み込み' },
];

/** null はブロックが使われていないこと */
export function blockText(c: Contract, id: BlockId): string | null {
  const { entry: e, condition: q, payout: p, debt: d, collateral: k, crossPlot: x, call } = c;
  switch (id) {
    case 'entry':
      if (e.max === 0) return d ? '無料で申し込める' : '無料';
      return e.to === 'owner' ? `${range(c)} CR を店に払う` : e.to === 'pool' ? `${range(c)} CR を競売の軍資金として預ける` : `${range(c)} CR を保証金として預ける`;
    case 'condition':
      switch (q.t) {
        case 'always': return null;
        case 'chance': return `勝率 ${pct(q.p)}`;
        case 'lossToday': return `今日 ${cr(q.min)} CR 以上負けた人だけ`;
        case 'cashMax': return `所持金 ${cr(q.max)} CR 以下の人だけ`;
        case 'creditMin': return `返済率 ${pct(q.min)} 以上の人だけ`;
        case 'notorietyMax': return `悪名度 ${q.max} 以下の人だけ`;
      } break;
    case 'payout': {
      if (e.to === 'pool') return `落札区画の売上の ${pct(p.memberShare)} を組合員に分配${p.ownerCut ? `。主催者の手数料 ${pct(p.ownerCut)}` : ''}`;
      if (d && p.mult === 0) return null;
      if (x?.on === 'breach') return `満期に ${pct(p.mult)} で返す`;
      const cap = p.cap === null ? (p.basis === 'loss' ? '。上限なし' : '') : `。上限 ${cr(p.cap)} CR`;
      const body = p.basis === 'loss' ? `損した額の ${pct(p.mult)} を支払う` : q.t === 'chance' ? `当たれば賭け金の ${p.mult} 倍` : `参加費の ${p.mult} 倍を支払う`;
      return body + cap + (p.ownerCut ? `。うち ${pct(p.ownerCut)} は店が取る` : '');
    }
    case 'debt': return d && `${cr(d.principal)} CR を貸す。${d.term}日後に ${cr(d.principal * (1 + d.interest))} CR 返済（利息 ${pct(d.interest)}）`;
    case 'collateral': return k && (k.take === 'sales' ? '返せなければ手元の現金と、以後の売上の半分を天引き' : `返せなければ区画の権利を没収${k.firstLien ? '。二重担保はお断り' : ''}`);
    case 'crossPlot': {
      if (!x) return null;
      const days = x.term === 1 ? '今日のうちに' : `${x.term}日以内に`, where = x.plot === 'any' ? '他のどこかの区画' : address(x.plot);
      if (x.on === 'loss') return `${days}${where}で負けたら発動${x.excludeOwn ? '。自分の店での負けは対象外' : ''}`;
      if (x.on === 'broke') return `${days}${where}が差し押さえになったら発動`;
      if (x.on === 'breach') return `${x.term}日間、片方が相手の店から配当を取ったら保証金を没収`;
      return '街で競売が始まると、自動で入札する';
    }
    case 'call': return call && (call.holder === 'owner' ? `客が賭けるたび、店が ${address(call.plot)} を自動で使う。当てられた損をそこから埋める` : `客が賭けるたび、店の払いで ${address(call.plot)} を客に付ける`);
  }
  return null;
}
export const VERB: Record<Kind, string> = { casino: '賭ける', loan: '借りる', insurance: '加入する', fund: '出資する', pact: '署名する', relief: '請求する' };
/** 看板の書体。店の素性が、読む前に伝わるようにする */
export const FACE: Record<Kind, string> = { casino: 'dela', loan: 'boku', insurance: 'maru', fund: 'dela', pact: 'dot', relief: 'maru' };
