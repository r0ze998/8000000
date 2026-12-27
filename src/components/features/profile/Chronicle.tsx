import React, { useMemo, useState } from 'react';
import { getGuest } from '../../../constants/guests';
import { parseGoenPart } from '../../../constants/goen';
import { toIslandPicture } from '../../../constants/islands';
import { getPart } from '../../../constants/shrineParts';
import { getStageLabel, getVariety, parseTree } from '../../../constants/trees';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GoenId, PartId, TreeId, VisitRecord } from '../../../types';
import { ChronicleEntry, getChronicle } from '../../../utils/chronicle';
import { getIslandName } from '../../../utils/islands';
import { PartThumb } from '../../common/PartList';
import Icon from '../../common/Icon';
import ShareModal from '../share/ShareModal';
import VisitSeal from './VisitSeal';
import './Chronicle.css';

type Filter = 'all' | 'prayer' | 'visit';

interface ChronicleProps {
  game: ShrineGame;
  shrineName: string;
  /** prayerId の祈りを開いて見せる */
  onOpenTree: (id: TreeId, prayerId?: string) => void;
  onOpenGoen: (id: GoenId) => void;
  onOpenShrine: (id: string) => void;
}

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'すべて' },
  { id: 'prayer', label: '祈りと木' },
  { id: 'visit', label: '参拝と社' }
];
const PAGE = 40;
const DAY_MS = 86400000;

const isShown = (filter: Filter, { kind }: ChronicleEntry) =>
  filter === 'all' || (filter === 'prayer' ? kind === 'prayer' || kind === 'growth' : kind === 'visit' || kind === 'goen' || kind === 'island');

const getMonth = (timestamp: number) => {
  const date = new Date(timestamp);
  return `${date.getFullYear()}年${date.getMonth() + 1}月`;
};

/** 社記。境内に起きたことを、新しい順に綴じる */
const Chronicle: React.FC<ChronicleProps> = ({ game, shrineName, onOpenTree, onOpenGoen, onOpenShrine }) => {
  const { state } = game;
  const [filter, setFilter] = useState<Filter>('all');
  const [length, setLength] = useState(PAGE);
  const [sharing, setSharing] = useState<VisitRecord | null>(null);
  const entries = useMemo(() => getChronicle(state), [state]);
  const matched = entries.filter(entry => isShown(filter, entry));
  const shown = matched.slice(0, length);
  const months = Array.from(new Set(shown.map(entry => getMonth(entry.timestamp))));

  const nameOf = (id: TreeId) => {
    const name = state.treeNames[id];
    const look = parseTree(id);
    return name ? `「${name}」` : look ? getVariety(look).name : '木';
  };

  const describe = (entry: ChronicleEntry): { picture: React.ReactNode; title: string; note?: string; word?: string; onOpen?: () => void; onShare?: () => void } => {
    switch (entry.kind) {
      case 'prayer': {
        const { treeId, giftId, isExtra, word, question, shrineName: distant } = entry.prayer;
        return {
          picture: (treeId ?? giftId) && <PartThumb id={(treeId ?? giftId) as PartId} size={64} />,
          title: distant ? `${distant}へ遥拝` : treeId ? `${nameOf(treeId)}${entry.isNew ? 'を植える' : 'に祈る'}` : giftId ? `${getPart(giftId).name}${isExtra ? 'に祈る' : 'を授かる'}` : '祈りを捧げる',
          note: word ? question : undefined,
          word,
          onOpen: treeId && (() => onOpenTree(treeId, entry.prayer.id))
        };
      }
      case 'growth': {
        const { treeId, stage } = entry;
        const look = parseTree(treeId);
        return {
          picture: <PartThumb id={treeId} size={64} />,
          title: `${nameOf(treeId)}が${look ? getStageLabel(stage, look.species) : stage.label}になる`,
          onOpen: () => onOpenTree(treeId)
        };
      }
      case 'visit': {
        const { visit, count } = entry;
        const waited = visit.wishedAt ? Math.round((visit.timestamp - visit.wishedAt) / DAY_MS) : 0;
        return {
          picture: <VisitSeal visit={visit} size={64} />,
          title: `${visit.shrineName}に参拝`,
          note: [count ? `${count}社目` : 'ふたたび', waited > 0 && `心に留めてから${waited}日`, visit.word && visit.question].filter(Boolean).join('。'),
          word: visit.word,
          onOpen: () => onOpenShrine(visit.shrineId),
          onShare: () => setSharing(visit)
        };
      }
      case 'goen': {
        const goen = parseGoenPart(entry.partId);
        return {
          picture: <PartThumb id={entry.partId} size={64} />,
          title: `${getPart(entry.partId).name}が${goen?.level === 1 ? '建つ' : '育つ'}`,
          onOpen: goen ? () => onOpenGoen(goen.goen.id) : undefined
        };
      }
      case 'island':
        return { picture: <PartThumb id={toIslandPicture(entry.islandId)} size={64} />, title: `${getIslandName(state, entry.islandId)}へ渡れるようになる` };
      default:
        return { picture: <PartThumb id={entry.guestId} size={64} />, title: `${getGuest(entry.guestId).name}が、はじめて訪れる` };
    }
  };

  return (
    <section className="chronicle">
      <div className="chronicle-filters" role="group" aria-label="絞り込み">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => {
              setFilter(id);
              setLength(PAGE);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {months.map(month => (
        <div key={month} className="chronicle-month">
          <h2>{month}</h2>
          <ol>
            {shown
              .filter(entry => getMonth(entry.timestamp) === month)
              .map(entry => {
                const { picture, title, note, word, onOpen, onShare } = describe(entry);
                const content = (
                  <>
                    <span className="chronicle-day">{new Date(entry.timestamp).getDate()}<small>日</small></span>
                    {picture}
                    <span className="chronicle-text">
                      <b>{title}</b>
                      {note && <small>{note}</small>}
                      {word && <span className="chronicle-word">{word}</span>}
                    </span>
                  </>
                );
                return (
                  <li key={entry.id} className={onShare ? 'shared' : ''}>
                    {onOpen ? <button type="button" onClick={onOpen}>{content}</button> : <div>{content}</div>}
                    {onShare && (
                      <button type="button" className="chronicle-share" aria-label={`${title}した印を、1枚の絵にする`} onClick={onShare}>
                        <Icon name="share" size={20} />
                      </button>
                    )}
                  </li>
                );
              })}
          </ol>
        </div>
      ))}
      {matched.length > length && (
        <button type="button" className="button button-small" onClick={() => setLength(value => value + PAGE)}>
          さらに前を見る
        </button>
      )}
      {sharing && <ShareModal subject={{ kind: 'visit', visit: sharing }} onClose={() => setSharing(null)} />}
      {!entries.length && <p className="chronicle-empty">{shrineName}の歩みは、ここに綴られていきます。はじめの一行は、祈りか参拝から。</p>}
      {entries.length > 0 && !matched.length && <p className="chronicle-empty">まだありません。</p>}
    </section>
  );
};

export default Chronicle;
