/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { DecisionPanel, StoryMode } from './components/CaseScenes';
import { newCase } from './game/story';
import { GameHUD } from './components/GameHUD';
import { EndModal, PauseModal, TerminalOverlay } from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import type { GameEngine } from './game/GameEngine';
import {
  GamePhase,
  HudSnapshot,
  RunSummary,
  SakshiLedger,
  getObjectiveText,
} from './game/rules';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  caseFile: newCase(),
  phase: GamePhase.INVESTIGATE_CORRIDOR,
  auditVision: false,
  flashlightOn: true,
  crouching: false,
  muted: false,
  terminalOpen: false,
  lampWattage: 40,
  signalStrength: 100,
  exposure: 0,
  lockdownTimer: 90,
  purgeProgress: 44,
  votes: 18,
  totalNodes: 42,
  ledgerStatus: 'GREEN',
  blockHash: '0x9F4A7D21',
  objective: getObjectiveText(GamePhase.INVESTIGATE_CORRIDOR),
  prompt: '',
  pointerLocked: false,
  elapsedTime: 0,
  defeatReason: null,
  hasSmearClue: false,
  scannerSmashed: false,
  cablePulled: false,
  nvmeCollected: false,
  toastText: '',
  distanceToGoal: 19,
  goalLabel: 'Node 412',
  activatedTrustees: [],
};

export default function App() {
  const [story, setStory] = useState(() => new URLSearchParams(location.search).get('story') === '1');
  function switchMode(enabled: boolean) {
    const url = new URL(location.href);
    url.searchParams.delete('autostart');
    if (enabled) url.searchParams.set('story', '1');
    else url.searchParams.delete('story');
    history.replaceState(null, '', url);
    setStory(enabled);
  }
  return story ? <StoryMode onTitle={() => switchMode(false)} /> : <Corridor onStory={() => switchMode(true)} />;
}

function Corridor({onStory}: {onStory: () => void}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    let mounted = true;
    import('./game/GameEngine').then(({GameEngine}) => {
      if (!mounted) return;
      engineRef.current = new GameEngine(
        el,
        {
          onHudUpdate: (snapshot) => setHud(snapshot),
          onRunEnd: (runSummary) => setSummary(runSummary),
          onContextLost: () => setContextLost(true),
        },
        autostart,
      );
      setReady(true);
    }).catch(err => {
      if (!mounted) return;
      console.error('Failed to initialize 3D corridor:', err);
      setContextLost(true);
    });

    return () => {
      mounted = false;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (contextLost) {
      engineRef.current?.dispose();
      engineRef.current = null;
    }
  }, [contextLost]);

  const ledger: SakshiLedger = engineRef.current?.getEscrowLedger() ?? new SakshiLedger();

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070b12]">
      {/* Isolated WebGL mount container — never unmounted by HUD re-renders */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070b12]/95 text-center p-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-100 mb-2">
              3D corridor unavailable
            </h1>
            <p className="text-sm text-slate-400 mb-5">
              Play all five endings without WebGL, or retry the corridor.
            </p>
            <button onClick={onStory} className="px-5 py-2.5 mr-3 border border-emerald-400 text-emerald-300 cursor-pointer">Story mode</button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-emerald-500 text-slate-950 font-display font-semibold text-sm uppercase cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      )}

      {!contextLost && !ready && (
        <div role="status" className="absolute inset-0 flex items-center justify-center text-emerald-300">
          Entering Nava-Sima…
        </div>
      )}
      {!contextLost && ready && <>
        {hud.screen === 'decision' && hud.caseFile.stage !== 'closed' && (
          <DecisionPanel key={hud.caseFile.stage} file={hud.caseFile} onChoose={action => engineRef.current?.choose(action)} />
        )}

        {hud.screen === 'title' && (
          <TitleOverlay onStory={onStory} onStart={() => engineRef.current?.startGame(true)} />
        )}

        {hud.screen === 'playing' && (
          <GameHUD
            hud={hud}
            onToggleAudit={() => engineRef.current?.toggleAuditVision()}
            onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
            onToggleTerminal={() => engineRef.current?.toggleTerminal()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onTogglePause={() => engineRef.current?.togglePause()}
            onRestart={() => engineRef.current?.restartGame()}
          />
        )}

        {hud.screen === 'playing' && hud.terminalOpen && (
          <TerminalOverlay
            hud={hud}
            ledger={ledger}
            onClose={() => engineRef.current?.toggleTerminal()}
          />
        )}

        {hud.screen === 'paused' && (
          <PauseModal
            onResume={() => engineRef.current?.resumeGame()}
            onRestart={() => engineRef.current?.restartGame()}
            onTitle={() => engineRef.current?.returnToTitle()}
          />
        )}

        {hud.screen === 'gameover' && summary && (
          <EndModal
            summary={summary}
            onReplay={() => {
              setSummary(null);
              engineRef.current?.restartGame();
            }}
            onTitle={() => {
              setSummary(null);
              engineRef.current?.returnToTitle();
            }}
          />
        )}
      </>}
    </main>
  );
}
