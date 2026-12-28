import React, { Suspense, useCallback, useEffect, useState } from 'react';
import './App.css';

// Components
import {
  AvatarStart,
  Backdrop,
  CompletionModal,
  Icon,
  Modal,
  MyShrine,
  PrayerSession,
  Profile,
  Ritual,
  VisitScene,
  Founding,
  Worship
} from './components';
import ArrivalGuide, { ArrivalStep } from './components/features/worship/ArrivalGuide';
import LoginModal from './components/features/login/LoginModal';
import VowModal from './components/features/vow/VowModal';
import { IconName } from './components/common/Icon';
import { Completion } from './components/features/worship/CompletionModal';
import { ProfileView } from './components/features/profile/Profile';

// Constants
import { Festival } from './constants/festivals';
import { Question, THANKS_QUESTION } from './constants/questions';
import { getPart } from './constants/shrineParts';
import { getStageLabel, getTreeStage, getVariety, parseTree } from './constants/trees';

// Hooks
import { STORAGE_KEYS } from './constants';
import { useOnboarding, useShrineGame, useShrineName } from './hooks';
import { useCloud } from './hooks/useCloud';

// Types
import { GameState, IslandId, PartId, PrayerAim, Reward, Ritual as RitualResult, Shrine, TreeId, TreeReward, VisitRecord } from './types';
import { ArrivalReading } from './types/ledger';

// Utils
import { loadFromLocalStorage, saveToLocalStorage } from './utils';
import { getArrival } from './utils/arrival';
import { Backup, markBackedUp } from './utils/backup';
import { askToKeepRecords, mayLoseRecords } from './utils/deviceUtils';
import { hideSplash, listenBack, resetBars, setBarsForSky, setHaptics, tapForReward, tapLightly } from './utils/native';
import { notifyPrayerEnd, syncReminder } from './utils/reminders';
import { getOwnFestival } from './utils/birth';
import { getMoonPhase } from './utils/koyomi';
import { isMourning } from './utils/mourning';
import { getSeason, getSky } from './utils/skyUtils';
import { playBell, unlockSound } from './utils/soundUtils';
import { hasPrayedOn, dayKey, getQuietTree, getTreeLabel, getUsualAim } from './utils/shrineGame';
import { getShownAvatar } from './utils/wear';
import { listenWidget, syncWidget } from './utils/widget';

const Explore = React.lazy(() => import('./components/features/explore/Explore'));

// =============================================================================
// Types & Constants
// =============================================================================

type TabType = 'myshrine' | 'worship' | 'explore' | 'profile';

const TABS: Array<{ id: TabType; icon: IconName; label: string }> = [
  { id: 'myshrine', icon: 'shrine', label: '境内' },
  { id: 'worship', icon: 'pray', label: '祈る' },
  { id: 'explore', icon: 'map', label: '参拝' },
  { id: 'profile', icon: 'book', label: '参拝帳' }
];

// 空の上端の色。スマートフォンの画面上部の帯に使う
const THEME_COLORS = { dawn: '#bfd0ee', day: '#8fcfe8', dusk: '#54568f', night: '#0c1533' };

/** 祈りを終えたときの見出し */
const describeTree = (state: GameState, { id, isNew, isGrown, isPromoted }: TreeReward): string => {
  const look = parseTree(id);
  if (!look) return '祈りを終えました';
  const name = state.treeNames[id] ?? getVariety(look).name;
  if (isNew) return `${name}を植えました`;
  if (isPromoted) return `${name}が${getStageLabel(getTreeStage(look.growth), look.species)}になりました`;
  return isGrown ? `${name}が育ちました` : `${name}に祈りました`;
};

// =============================================================================
// Main Component
// =============================================================================

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('myshrine');
  const [selectedPart, setSelectedPart] = useState<PartId | null>(null);
  /** 開いたときに渡る小島 */
  const [island, setIsland] = useState<IslandId | null>(null);
  /** 着替えの画面を開いている */
  const [isAvatarOpen, setIsAvatarOpen] = useState(false);
  /** 社の中に入っている */
  const [isRoomOpen, setIsRoomOpen] = useState(false);
  const [foundPart, setFoundPart] = useState<PartId | null>(null);
  const [prayTree, setPrayTree] = useState<TreeId | null>(null);
  const [focusShrineId, setFocusShrineId] = useState<string | null>(null);
  const [profileView, setProfileView] = useState<ProfileView>('chronicle');
  const [ritual, setRitual] = useState<{ prayerType: string; question: Question; aim: PrayerAim; festival: Festival | null; vowId?: string } | null>(null);
  const [isVowOpen, setIsVowOpen] = useState(false);
  const [completion, setCompletion] = useState<Completion | null>(null);
  /** 参拝を記録したあと、分身が手を合わせている */
  const [arrival, setArrival] = useState<VisitRecord | null>(null);
  const endArrival = useCallback(() => setArrival(null), []);
  /** 着いてから、お参りを終えるまでの案内 */
  const [guideStep, setGuideStep] = useState<ArrivalStep | null>('back');
  const [isRenaming, setIsRenaming] = useState(false);
  const [isAlertClosed, setIsAlertClosed] = useState(false);
  const [isKeepNoticeClosed, setIsKeepNoticeClosed] = useState(() => loadFromLocalStorage(STORAGE_KEYS.KEEP_NOTICE_CLOSED, false));
  const [now, setNow] = useState(() => new Date());

  const { needsOnboarding, isLoading, completeOnboarding } = useOnboarding();
  const { shrineName, updateShrineName } = useShrineName();
  const game = useShrineGame();
  const { state, completePrayer, completeRitual, recordVisit, arrive, leaveArrival, thankVow } = game;
  /** 神社が生まれたあと、一度だけログインに誘う */
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isLoginAsked, setIsLoginAsked] = useState(() => loadFromLocalStorage(STORAGE_KEYS.LOGIN_ASKED, false));
  const closeLogin = () => {
    setIsLoginOpen(false);
    setIsLoginAsked(true);
    saveToLocalStorage(STORAGE_KEYS.LOGIN_ASKED, true);
  };

  const cloud = useCloud({
    state,
    shrineName,
    isBusy: isLoading || Boolean(state.activePrayer || ritual),
    onTake: (next, name) => {
      const restored = game.restore(next);
      if (!restored) return null;
      if (name) updateShrineName(name);
      // はじめる前の画面から戻した。知らせの小窓は、境内でそのまま出す
      if (needsOnboarding) {
        setIsLoginOpen(true);
        completeOnboarding();
      }
      return restored;
    }
  });

  const sky = getSky(state.settings.sky, now);
  const season = getSeason(now);
  // 月の形は、1日に何度も描き直すほどは変わらない
  const moon = Math.round(getMoonPhase(now.getTime()) * 120) / 120;
  const festival = getOwnFestival(state, now.getTime());
  const isResting = isMourning(state, now.getTime());
  // 着いた直後は now のほうが古いことがあるので、いまの時刻で見る
  const waiting = getArrival(state, Date.now());

  /** 島だけを眺めている。お参りの途中は、記録しそこねないよう、いつもの画面で開く */
  const [isViewing, setIsViewing] = useState<boolean>(() => !waiting && loadFromLocalStorage(STORAGE_KEYS.VIEWING, false));
  const isWaiting = Boolean(waiting);
  useEffect(() => {
    if (isWaiting) setIsViewing(false);
  }, [isWaiting]);

  // 時刻に合わせて空を変える
  useEffect(() => {
    const update = () => {
      if (!document.hidden) setNow(new Date());
    };
    // お参りから戻ってきた
    const greet = () => {
      if (!document.hidden) setGuideStep('back');
    };
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    document.addEventListener('visibilitychange', greet);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      document.removeEventListener('visibilitychange', greet);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.sky = sky;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[sky]);
    setBarsForSky(sky, THEME_COLORS[sky]);
  }, [sky]);

  useEffect(() => {
    hideSplash();
    window.addEventListener('pagehide', resetBars);
    return () => window.removeEventListener('pagehide', resetBars);
  }, []);

  useEffect(() => setHaptics(state.settings.haptics), [state.settings.haptics]);

  // 開くたび、境内が変わるたびに、先のお知らせを決め直す
  useEffect(() => (isLoading ? undefined : syncReminder(state)), [isLoading, state]);

  const openTab = useCallback((tab: TabType) => {
    setSelectedPart(null);
    setFoundPart(null);
    setIsland(null);
    setIsRoomOpen(false);
    setIsAvatarOpen(false);
    setFocusShrineId(null);
    setPrayTree(null);
    setIsViewing(false);
    setActiveTab(tab);
  }, []);

  /** 選んだほうを覚えておき、次もその画面で開く */
  const view = useCallback(
    (isOn: boolean) => {
      if (isOn) openTab('myshrine');
      setIsViewing(isOn);
      saveToLocalStorage(STORAGE_KEYS.VIEWING, isOn);
    },
    [openTab]
  );

  const openProfile = useCallback(
    (view: ProfileView) => {
      openTab('profile');
      setProfileView(view);
    },
    [openTab]
  );

  const pray = useCallback(
    (id?: TreeId) => {
      openTab('worship');
      setPrayTree(id ?? null);
    },
    [openTab]
  );

  const findPart = useCallback(
    (id: PartId) => {
      openTab('myshrine');
      setFoundPart(id);
    },
    [openTab]
  );

  const placePart = useCallback(
    (id: PartId) => {
      openTab('myshrine');
      setSelectedPart(id);
    },
    [openTab]
  );

  const openShrine = useCallback(
    (id: string) => {
      openTab('explore');
      setFocusShrineId(id);
    },
    [openTab]
  );

  // 部品を置いている間は、終わるまで待つ
  const today = dayKey(now.getTime());
  const isWidgetReady = !needsOnboarding && !isLoading && !selectedPart && !state.activePrayer && !ritual;
  useEffect(
    () => (isWidgetReady ? syncWidget(state, shrineName, season) : undefined),
    [isWidgetReady, state, shrineName, season, today]
  );
  useEffect(() => listenWidget(() => openTab('worship')), [openTab]);

  // 祈っている間と境内では、戻る操作でアプリを離れる
  const canGoHome = !needsOnboarding && !state.activePrayer && !ritual && activeTab !== 'myshrine';
  useEffect(
    () =>
      listenBack(() => {
        if (isViewing) view(false);
        else if (canGoHome) openTab('myshrine');
        return isViewing || canGoHome;
      }),
    [isViewing, view, canGoHome, openTab]
  );

  // 誘うのは一度だけ。開いたあとは、預かり終えるまで同じ小窓で知らせる
  const canAskLogin = cloud.isAvailable && !isLoginAsked && !needsOnboarding && !isLoading && activeTab === 'myshrine';
  useEffect(() => {
    if (canAskLogin && (cloud.status === 'out' || cloud.status === 'choose')) setIsLoginOpen(true);
  }, [canAskLogin, cloud.status]);

  const travelAvatar = arrival && getShownAvatar(state);
  const prayerEndsAt = state.activePrayer?.endsAt;
  const prayerGift = state.activePrayer?.giftId;
  const prayerTree = state.activePrayer && !prayerGift ? getQuietTree(state, state.activePrayer) : null;
  const prayerName = prayerGift ? getPart(prayerGift).name : prayerTree && getTreeLabel(state, state.activePrayer?.treeId ?? prayerTree);
  useEffect(
    () => (prayerEndsAt && prayerName ? notifyPrayerEnd(prayerEndsAt, prayerName) : undefined),
    [prayerEndsAt, prayerName]
  );

  const celebrate = useCallback((result: { state: GameState; reward: Reward } | null) => {
    if (!result) return;
    const { tree, gift } = result.reward;
    const { prayers, settings } = result.state;
    if (settings.sound) playBell();
    tapForReward();
    setCompletion({ title: tree ? describeTree(result.state, tree) : gift ? `${getPart(gift.id).name}${gift.isNew ? 'を授かりました' : 'に祈りました'}` : '祈りを終えました', reward: result.reward, prayer: prayers[prayers.length - 1] });
  }, []);

  const handlePrayerFinish = useCallback(() => {
    celebrate(completePrayer());
  }, [celebrate, completePrayer]);

  const handleRitualFinish = useCallback(
    (result: RitualResult) => {
      setRitual(null);
      celebrate(completeRitual(result));
      if (ritual?.vowId) thankVow(ritual.vowId);
    },
    [celebrate, completeRitual, thankVow, ritual]
  );

  const handleArrived = useCallback(
    (shrine: Shrine, reading: ArrivalReading) => {
      arrive(shrine, reading);
      tapLightly();
      setGuideStep('enter');
    },
    [arrive]
  );

  /** お参りを終えた。ここではじめて記録し、授かったものを渡す */
  const handleVisited = useCallback(() => {
    const result = recordVisit();
    setGuideStep(null);
    if (!result) return;
    askToKeepRecords();
    tapForReward();
    const visit = result.state.visits[result.state.visits.length - 1];
    if (visit && getShownAvatar(result.state)) {
      if (result.state.settings.sound) unlockSound();
      setArrival(visit);
    }
    setCompletion({ title: 'ようこそお参りくださいました', reward: result.reward, visit });
  }, [recordVisit]);

  // はじめる前の案内と同じ内容なので、そこを通った人には出さない
  const closeKeepNotice = () => {
    setIsKeepNoticeClosed(true);
    saveToLocalStorage(STORAGE_KEYS.KEEP_NOTICE_CLOSED, true);
  };

  if (isLoading) return <div className="app" data-sky={sky} />;

  if (needsOnboarding) {
    return (
      <div className="app" data-sky={sky}>
        <Backdrop moon={moon} />
        <Founding
          state={state}
          sky={sky}
          season={season}
          onDone={({ name, avatar, startedAt, duration }) => {
            updateShrineName(name);
            game.found(startedAt, duration, avatar);
            completeOnboarding();
            askToKeepRecords();
          }}
          onReadGuide={closeKeepNotice}
          onRestore={(backup: Backup) => {
            const restored = game.restore(backup.game, backup.ledger);
            if (!restored) return false;
            markBackedUp(restored);
            if (typeof backup.shrineName === 'string') updateShrineName(backup.shrineName.slice(0, 10));
            completeOnboarding();
            closeKeepNotice();
            askToKeepRecords();
            return true;
          }}
          onLogin={cloud.isAvailable ? () => setIsLoginOpen(true) : undefined}
        />
        {isLoginOpen && <LoginModal cloud={cloud} shrineName={null} onClose={() => setIsLoginOpen(false)} />}
      </div>
    );
  }

  if (state.activePrayer) {
    return (
      <div className="app" data-sky={sky}>
        <Backdrop moon={moon} />
        <PrayerSession
          prayer={state.activePrayer}
          state={state}
          sky={sky}
          season={season}
          onFinish={handlePrayerFinish}
          onCancel={game.cancelPrayer}
        />
      </div>
    );
  }

  // 分身の姿は、こちらで決めない。前の版から使っている人にも、一度だけ選んでもらう
  if (!state.avatar && state.settings.showAvatar) {
    return (
      <div className="app" data-sky={sky}>
        <Backdrop moon={moon} />
        <AvatarStart season={season} onChoose={game.setAvatar} />
      </div>
    );
  }

  if (ritual) {
    return (
      <div className="app" data-sky={sky}>
        <Backdrop moon={moon} />
        <Ritual
          prayerType={ritual.prayerType}
          aim={ritual.aim}
          question={ritual.question}
          festival={ritual.festival}
          state={state}
          sky={sky}
          season={season}
          onFinish={handleRitualFinish}
          onCancel={() => setRitual(null)}
        />
      </div>
    );
  }

  return (
    <div className="app" data-sky={sky} data-tab={activeTab}>
      <Backdrop moon={moon} />
      <main className="app-main">
        {activeTab === 'myshrine' && (
          <MyShrine
            game={game}
            shrineName={shrineName}
            sky={sky}
            season={season}
            now={now}
            selectedPart={selectedPart}
            foundPart={foundPart}
            initialIsland={island}
            isAvatarOpen={isAvatarOpen}
            onOpenAvatar={setIsAvatarOpen}
            isRoomOpen={isRoomOpen}
            onOpenRoom={setIsRoomOpen}
            onSelectPart={setSelectedPart}
            onRename={() => setIsRenaming(true)}
            onPray={pray}
            onExplore={() => openTab('explore')}
            onOpenShrine={openShrine}
            onOpenChronicle={() => openProfile('chronicle')}
            onOpenVows={() => setIsVowOpen(true)}
            waiting={waiting}
            onReturn={() => setGuideStep('back')}
            isViewing={isViewing}
            onView={view}
          />
        )}
        {activeTab === 'worship' && (
          <Worship
            game={game}
            sky={sky}
            season={season}
            now={now}
            initialTree={prayTree}
            onOpenVows={() => setIsVowOpen(true)}
            onRitual={(prayerType, question, aim) => setRitual({ prayerType, question, aim, festival })}
          />
        )}
        {activeTab === 'explore' && (
          <Suspense fallback={<p className="app-loading" role="status">地図を読み込み中...</p>}>
            <Explore
              game={game}
              focusShrineId={focusShrineId}
              onArrived={handleArrived}
              onReturn={() => setGuideStep('back')}
            />
          </Suspense>
        )}
        {activeTab === 'profile' && (
          <Profile
            game={game}
            shrineName={shrineName}
            onRename={() => setIsRenaming(true)}
            onRestoreName={updateShrineName}
            cloud={cloud}
            view={profileView}
            onChangeView={setProfileView}
            onOpenShrine={openShrine}
            onExplore={() => openTab('explore')}
            onPlace={placePart}
            onFind={findPart}
            onPray={pray}
            onOpenVows={() => setIsVowOpen(true)}
          />
        )}
      </main>

      <TabNavigation activeTab={activeTab} isHidden={isViewing} hasPrayed={isResting || hasPrayedOn(state, now.getTime())} onTabChange={openTab} />

      {(game.saveFailed || game.wasBroken) && !isAlertClosed && (
        <div className="app-alert" role="alert">
          <p>
            {game.saveFailed
              ? 'この端末に記録を保存できませんでした。空き容量や、プライベートブラウズでないかを確かめてください'
              : '前の記録を読めなかったため、新しい境内で始めました'}
          </p>
          <button type="button" aria-label="閉じる" onClick={() => setIsAlertClosed(true)}>
            <Icon name="close" size={20} />
          </button>
        </div>
      )}

      {mayLoseRecords() && !isKeepNoticeClosed && !completion && !isViewing && activeTab === 'myshrine' && (
        <div className="app-alert" role="status">
          <p>
            iPhoneとiPadでは、7日ほど開かないと記録が消えることがあります
            <button
              type="button"
              className="app-alert-action"
              onClick={() => {
                closeKeepNotice();
                openProfile('settings');
              }}
            >
              残す方法を見る
            </button>
          </p>
          <button type="button" aria-label="閉じる" onClick={closeKeepNotice}>
            <Icon name="close" size={20} />
          </button>
        </div>
      )}

      {isVowOpen && (
        <VowModal
          game={game}
          onThank={({ id }) => {
            setIsVowOpen(false);
            if (state.settings.sound) unlockSound();
            setRitual({ prayerType: 'gratitude', question: THANKS_QUESTION, aim: getUsualAim(state, Date.now()), festival: null, vowId: id });
          }}
          onClose={() => setIsVowOpen(false)}
        />
      )}

      {waiting && guideStep && !completion && (
        <ArrivalGuide
          arrival={waiting}
          step={guideStep}
          isResting={isResting}
          moon={moon}
          onStep={setGuideStep}
          onDone={handleVisited}
          onLeave={leaveArrival}
          onClose={() => setGuideStep(null)}
        />
      )}

      {arrival && travelAvatar && (
        <VisitScene visit={arrival} avatar={travelAvatar} state={state} sky={sky} season={season} moon={moon} onEnd={endArrival} />
      )}

      {completion && !arrival && (
        <CompletionModal
          completion={completion}
          game={game}
          shrineName={shrineName}
          onPlace={id => {
            setCompletion(null);
            placePart(id);
          }}
          onFind={id => {
            setCompletion(null);
            findPart(id);
          }}
          onOpenAvatar={() => {
            setCompletion(null);
            openTab('myshrine');
            setIsAvatarOpen(true);
          }}
          onOpenRoom={() => {
            setCompletion(null);
            openTab('myshrine');
            setIsRoomOpen(true);
          }}
          onVisitIsland={id => {
            setCompletion(null);
            openTab('myshrine');
            setIsland(id);
          }}
          onClose={() => setCompletion(null)}
        />
      )}

      {isLoginOpen && !completion && !arrival && <LoginModal cloud={cloud} shrineName={shrineName} onClose={closeLogin} />}

      {isRenaming && (
        <RenameModal
          initialName={shrineName}
          onSave={name => {
            updateShrineName(name);
            setIsRenaming(false);
          }}
          onClose={() => setIsRenaming(false)}
        />
      )}
    </div>
  );
};

// =============================================================================
// Sub Components
// =============================================================================

interface TabNavigationProps {
  activeTab: TabType;
  isHidden: boolean;
  /** 今日はもう手を合わせた。まだなら、祈るに小さな灯をともす */
  hasPrayed: boolean;
  onTabChange: (tab: TabType) => void;
}

const TabNavigation = React.memo<TabNavigationProps>(({ activeTab, isHidden, hasPrayed, onTabChange }) => (
  <nav className={`tab-navigation ${isHidden ? 'hidden' : ''}`} aria-label="画面の切り替え">
    {TABS.map(tab => (
      <button
        key={tab.id}
        type="button"
        className={`tab-button ${activeTab === tab.id ? 'active' : ''} ${tab.id === 'worship' && !hasPrayed ? 'waiting' : ''}`}
        aria-current={activeTab === tab.id ? 'page' : undefined}
        onClick={() => onTabChange(tab.id)}
      >
        <Icon name={tab.icon} />
        <span>{tab.label}</span>
      </button>
    ))}
  </nav>
));

interface RenameModalProps {
  initialName: string;
  onSave: (name: string) => void;
  onClose: () => void;
}

const RenameModal: React.FC<RenameModalProps> = ({ initialName, onSave, onClose }) => {
  const [name, setName] = useState(initialName);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim()) onSave(name);
  };

  return (
    <Modal title="神社の名前" onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <h2>神社の名前</h2>
        <input
          className="text-input"
          aria-label="神社の名前"
          value={name}
          maxLength={10}
          autoComplete="off"
          onChange={event => setName(event.target.value)}
        />
        <button type="submit" className="button button-primary" disabled={!name.trim()}>
          保存
        </button>
      </form>
    </Modal>
  );
};

export default App;
