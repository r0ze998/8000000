import React, { useState } from 'react';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { GoenId, PartId, TreeId } from '../../../types';
import { getBirthKou } from '../../../utils/birth';
import { countGoen, countPrayedDays, countVisitedShrines, listSlips } from '../../../utils/shrineGame';
import { countVisitDays } from '../../../utils/ujigami';
import Icon from '../../common/Icon';
import { PartThumb } from '../../common/PartList';
import BirthModal from '../birth/BirthModal';
import CharmBook from '../charms/CharmBook';
import OmikujiBook from '../omikuji/OmikujiBook';
import UjigamiModal from '../ujigami/UjigamiModal';
import GoenCard from '../provenance/GoenCard';
import TreeCard from '../provenance/TreeCard';
import Chronicle from './Chronicle';
import GoenBook from './GoenBook';
import GreatShrineBook from './GreatShrineBook';
import PrayerGifts from './PrayerGifts';
import Settings from './Settings';
import { Cloud } from '../../../hooks/useCloud';
import './Profile.css';

export type ProfileView = 'chronicle' | 'charms' | 'goen' | 'great' | 'settings';

interface ProfileProps {
  game: ShrineGame;
  cloud: Cloud;
  shrineName: string;
  view: ProfileView;
  onChangeView: (view: ProfileView) => void;
  onRename: () => void;
  onRestoreName: (name: string) => void;
  /** 地図でその神社を開く */
  onOpenShrine: (id: string) => void;
  onExplore: () => void;
  /** その木に祈りにいく */
  onPray: (id: TreeId) => void;
  /** 境内で、その部品を置き始める */
  onPlace: (id: PartId) => void;
  /** 境内で、置いてある部品に寄る */
  onFind: (id: PartId) => void;
  onOpenVows: () => void;
}

const VIEWS: Array<{ id: ProfileView; label: string }> = [
  { id: 'chronicle', label: '社記' },
  { id: 'charms', label: '縁起物' },
  { id: 'goen', label: 'ご縁' },
  { id: 'great', label: '大社' },
  { id: 'settings', label: '設定' }
];

const Profile: React.FC<ProfileProps> = ({
  game,
  cloud,
  shrineName,
  view,
  onChangeView,
  onRename,
  onRestoreName,
  onOpenShrine,
  onExplore,
  onPray,
  onPlace,
  onFind,
  onOpenVows
}) => {
  const { state } = game;
  const [tree, setTree] = useState<{ id: TreeId; prayerId?: string } | null>(null);
  const [goen, setGoen] = useState<GoenId | null>(null);

  const [isUjigamiOpen, setIsUjigamiOpen] = useState(false);
  const [isSlipsOpen, setIsSlipsOpen] = useState(false);
  const [isBirthOpen, setIsBirthOpen] = useState(false);
  const { ujigami, birth } = state;
  const birthKou = birth && getBirthKou(birth);

  const stats = [
    { label: '祈り', value: state.prayers.length, unit: '回' },
    { label: '参拝した神社', value: countVisitedShrines(state), unit: '社' },
    { label: '結んだご縁', value: countGoen(state.visits).size, unit: '' },
    { label: '手を合わせた日', value: countPrayedDays(state), unit: '日' }
  ];

  return (
    <div className="profile page">
      <h1 className="page-title">参拝帳</h1>
      <div className="profile-views" role="tablist" aria-label="参拝帳の項目">
        {VIEWS.map(({ id, label }) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => onChangeView(id)}>
            {label}
          </button>
        ))}
      </div>

      {view === 'chronicle' && (
        <>
          <dl className="profile-stats">
            {stats.map(stat => (
              <div key={stat.label}>
                <dt>{stat.label}</dt>
                <dd>
                  {stat.value}
                  <small>{stat.unit}</small>
                </dd>
              </div>
            ))}
          </dl>
          <button type="button" className="profile-ujigami" onClick={() => setIsUjigamiOpen(true)}>
            <PartThumb id={`kami-${ujigami?.kamiId ?? 'ubusuna'}`} size={72} />
            <span>
              氏神さま
              <b>{ujigami ? ujigami.shrineName : 'まだ決めていません'}</b>
              {ujigami
                ? `${ujigami.kamiName}。${countVisitDays(state.visits, ujigami.shrineId)}日お参りしました`
                : '近くの1社を決めると、祈りに神さまが現れます'}
            </span>
            <Icon name="chevron" size={20} />
          </button>
          <button type="button" className="profile-ujigami" onClick={() => setIsBirthOpen(true)}>
            <PartThumb id={birthKou ? `sign-${birthKou.index}` : 'sign-birthday'} size={72} />
            <span>
              生まれの札
              <b>{birthKou ? birthKou.name : 'まだつくっていません'}</b>
              {birthKou ? birthKou.meaning : '生まれた日の季節を、1枚の札にします'}
            </span>
            <Icon name="chevron" size={20} />
          </button>
          <button type="button" className="profile-ujigami" onClick={onOpenVows}>
            <PartThumb id="ema-1" size={72} />
            <span>
              絵馬
              <b>{state.vows.length ? '掛けた願い' : 'まだ掛けていません'}</b>
              願いを書いて掛け、実ったらお礼を伝えます
            </span>
            <Icon name="chevron" size={20} />
          </button>
          <button type="button" className="profile-ujigami" onClick={() => setIsSlipsOpen(true)}>
            <PartThumb id="musubi-1" size={72} />
            <span>
              おみくじ
              <b>{listSlips(state).length ? '持ち帰った紙' : 'まだ持ち帰っていません'}</b>
              引いた言葉を、いつでも読み返せます
            </span>
            <Icon name="chevron" size={20} />
          </button>
          <PrayerGifts state={state} />
          <Chronicle
            game={game}
            shrineName={shrineName}
            onOpenTree={(id, prayerId) => setTree({ id, prayerId })}
            onOpenGoen={setGoen}
            onOpenShrine={onOpenShrine}
          />
          <p className="profile-note">印はこのアプリの記録です。神社で授かる御朱印ではありません。</p>
        </>
      )}
      {view === 'charms' && <CharmBook game={game} onPlace={onPlace} onFind={onFind} />}
      {view === 'goen' && <GoenBook visits={state.visits} onOpenGoen={setGoen} />}
      {view === 'great' && <GreatShrineBook visits={state.visits} onOpenShrine={onOpenShrine} />}
      {view === 'settings' && (
        <Settings game={game} cloud={cloud} shrineName={shrineName} onRename={onRename} onRestoreName={onRestoreName} />
      )}

      {isUjigamiOpen && (
        <UjigamiModal game={game} onExplore={onExplore} onOpenShrine={onOpenShrine} onClose={() => setIsUjigamiOpen(false)} />
      )}
      {isSlipsOpen && <OmikujiBook state={state} onClose={() => setIsSlipsOpen(false)} />}
      {isBirthOpen && <BirthModal game={game} now={new Date()} onClose={() => setIsBirthOpen(false)} />}
      {tree && (
        <TreeCard {...tree} game={game} onPray={onPray} onPlace={onPlace} onFind={onFind} onClose={() => setTree(null)} />
      )}
      {goen && (
        <GoenCard id={goen} game={game} onPlace={onPlace} onFind={onFind} onOpenShrine={onOpenShrine} onClose={() => setGoen(null)} />
      )}
    </div>
  );
};

export default Profile;
