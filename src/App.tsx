import React, { Suspense, useCallback, useEffect, useState } from 'react';
import './App.css';

// Components
import {
  Backdrop,
  CompletionModal,
  Icon,
  Modal,
  MyShrine,
  PrayerSession,
  Profile,
  Welcome,
  Worship
} from './components';
import { IconName } from './components/common/Icon';
import { Completion } from './components/features/worship/CompletionModal';

// Constants
import { PRAYER_TYPES } from './constants/prayerTypes';
import { getPart } from './constants/shrineParts';

// Hooks
import { STORAGE_KEYS } from './constants';
import { useOnboarding, useShrineGame, useShrineName } from './hooks';

// Types
import { PartId, Shrine } from './types';

// Utils
import { loadFromLocalStorage, saveToLocalStorage } from './utils';
import { markBackedUp } from './utils/backup';
import { askToKeepRecords, mayLoseRecords } from './utils/deviceUtils';
import { hideSplash, listenBack, resetBars, setBarsForSky, tapForReward } from './utils/native';
import { notifyPrayerEnd, syncReminder } from './utils/reminders';
import { getSeason, getSky } from './utils/skyUtils';
import { playBell } from './utils/soundUtils';
import { dayKey } from './utils/shrineGame';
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

// =============================================================================
// Main Component
// =============================================================================

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('myshrine');
  const [selectedPart, setSelectedPart] = useState<PartId | null>(null);
  const [focusShrineId, setFocusShrineId] = useState<string | null>(null);
  const [distantShrine, setDistantShrine] = useState<string | null>(null);
  const [completion, setCompletion] = useState<Completion | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [isAlertClosed, setIsAlertClosed] = useState(false);
  const [isKeepNoticeClosed, setIsKeepNoticeClosed] = useState(() => loadFromLocalStorage(STORAGE_KEYS.KEEP_NOTICE_CLOSED, false));
  const [now, setNow] = useState(() => new Date());

  const { needsOnboarding, isLoading, completeOnboarding } = useOnboarding();
  const { shrineName, updateShrineName } = useShrineName();
  const game = useShrineGame();
  const { state, completePrayer, recordVisit } = game;

  const sky = getSky(state.settings.sky, now);
  const season = getSeason(now);

  // 時刻に合わせて空を変える
  useEffect(() => {
    const update = () => {
      if (!document.hidden) setNow(new Date());
    };
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.sky = sky;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[sky]);
    setBarsForSky(sky);
  }, [sky]);

  useEffect(() => {
    hideSplash();
    syncReminder();
    window.addEventListener('pagehide', resetBars);
    return () => window.removeEventListener('pagehide', resetBars);
  }, []);

  const openTab = useCallback((tab: TabType) => {
    setSelectedPart(null);
    setFocusShrineId(null);
    setActiveTab(tab);
  }, []);

  const openShrine = useCallback(
    (id: string) => {
      openTab('explore');
      setFocusShrineId(id);
    },
    [openTab]
  );

  // 部品を置いている間は、終わるまで待つ
  const today = dayKey(now.getTime());
  const isWidgetReady = !needsOnboarding && !isLoading && !selectedPart && !state.activePrayer;
  useEffect(
    () => (isWidgetReady ? syncWidget(state, shrineName, season) : undefined),
    [isWidgetReady, state, shrineName, season, today]
  );
  useEffect(() => listenWidget(() => openTab('worship')), [openTab]);

  // 祈っている間と境内では、戻る操作でアプリを離れる
  const canGoHome = !needsOnboarding && !state.activePrayer && activeTab !== 'myshrine';
  useEffect(
    () =>
      listenBack(() => {
        if (canGoHome) openTab('myshrine');
        return canGoHome;
      }),
    [canGoHome, openTab]
  );

  const prayerEndsAt = state.activePrayer?.endsAt;
  const prayerPart = PRAYER_TYPES.find(item => item.id === state.activePrayer?.prayerType)?.partId;
  useEffect(
    () => (prayerEndsAt && prayerPart ? notifyPrayerEnd(prayerEndsAt, getPart(prayerPart).name) : undefined),
    [prayerEndsAt, prayerPart]
  );

  const handlePrayerFinish = useCallback(() => {
    const result = completePrayer();
    if (!result) return;
    const { prayers, settings } = result.state;
    const type = PRAYER_TYPES.find(item => item.id === prayers[prayers.length - 1]?.prayerType);
    if (settings.sound) playBell();
    tapForReward();
    if (type) setCompletion({ title: `${getPart(type.partId).name}が育ちました`, reward: result.reward });
  }, [completePrayer]);

  const handleVisited = useCallback(
    (shrine: Shrine) => {
      const result = recordVisit(shrine);
      if (!result) return;
      askToKeepRecords();
      tapForReward();
      setCompletion({
        title: 'ようこそお参りくださいました',
        reward: result.reward,
        visit: result.state.visits[result.state.visits.length - 1]
      });
    },
    [recordVisit]
  );

  const handlePrayFromAfar = useCallback(
    (shrine: Shrine) => {
      setDistantShrine(shrine.name);
      openTab('worship');
    },
    [openTab]
  );

  // はじめる前の案内と同じ内容なので、そこを通った人には出さない
  const closeKeepNotice = () => {
    setIsKeepNoticeClosed(true);
    saveToLocalStorage(STORAGE_KEYS.KEEP_NOTICE_CLOSED, true);
  };

  if (isLoading) return <div className="app" data-sky={sky} />;

  if (needsOnboarding) {
    return (
      <div className="app" data-sky={sky}>
        <Backdrop />
        <Welcome
          sky={sky}
          season={season}
          onStart={name => {
            updateShrineName(name);
            completeOnboarding();
            closeKeepNotice();
            askToKeepRecords();
          }}
          onRestore={backup => {
            const restored = game.restore(backup.game);
            if (!restored) return false;
            markBackedUp(restored);
            if (typeof backup.shrineName === 'string') updateShrineName(backup.shrineName.slice(0, 10));
            completeOnboarding();
            closeKeepNotice();
            askToKeepRecords();
            return true;
          }}
        />
      </div>
    );
  }

  if (state.activePrayer) {
    return (
      <div className="app" data-sky={sky}>
        <Backdrop />
        <PrayerSession
          prayer={state.activePrayer}
          sky={sky}
          season={season}
          onFinish={handlePrayerFinish}
          onCancel={game.cancelPrayer}
        />
      </div>
    );
  }

  return (
    <div className="app" data-sky={sky} data-tab={activeTab}>
      <Backdrop />
      <main className="app-main">
        {activeTab === 'myshrine' && (
          <MyShrine
            game={game}
            shrineName={shrineName}
            sky={sky}
            season={season}
            now={now}
            selectedPart={selectedPart}
            onSelectPart={setSelectedPart}
            onRename={() => setIsRenaming(true)}
            onPray={() => openTab('worship')}
            onExplore={() => openTab('explore')}
            onOpenShrine={openShrine}
          />
        )}
        {activeTab === 'worship' && (
          <Worship
            game={game}
            sky={sky}
            season={season}
            distantShrine={distantShrine}
            onClearDistantShrine={() => setDistantShrine(null)}
          />
        )}
        {activeTab === 'explore' && (
          <Suspense fallback={<p className="app-loading" role="status">地図を読み込み中...</p>}>
            <Explore
              game={game}
              focusShrineId={focusShrineId}
              onVisited={handleVisited}
              onPrayFromAfar={handlePrayFromAfar}
            />
          </Suspense>
        )}
        {activeTab === 'profile' && (
          <Profile
            game={game}
            shrineName={shrineName}
            onRename={() => setIsRenaming(true)}
            onRestoreName={updateShrineName}
            onExplore={() => openTab('explore')}
            onOpenShrine={openShrine}
          />
        )}
      </main>

      <TabNavigation activeTab={activeTab} onTabChange={openTab} />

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

      {mayLoseRecords() && !isKeepNoticeClosed && !completion && activeTab === 'myshrine' && (
        <div className="app-alert" role="status">
          <p>
            iPhoneとiPadでは、7日ほど開かないと記録が消えることがあります
            <button
              type="button"
              className="app-alert-action"
              onClick={() => {
                closeKeepNotice();
                openTab('profile');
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

      {completion && (
        <CompletionModal
          completion={completion}
          game={game}
          shrineName={shrineName}
          onPlace={id => {
            setCompletion(null);
            openTab('myshrine');
            setSelectedPart(id);
          }}
          onClose={() => setCompletion(null)}
        />
      )}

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
  onTabChange: (tab: TabType) => void;
}

const TabNavigation = React.memo<TabNavigationProps>(({ activeTab, onTabChange }) => (
  <nav className="tab-navigation" aria-label="画面の切り替え">
    {TABS.map(tab => (
      <button
        key={tab.id}
        type="button"
        className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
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
