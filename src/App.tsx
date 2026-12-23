/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { EndModal, PauseModal, TerminalOverlay } from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { GameEngine } from './game/GameEngine';
import {
  GamePhase,
  HudSnapshot,
  RunSummary,
  SakshiLedger,
  getObjectiveText,
} from './game/rules';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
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
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    let engine: GameEngine | null = null;
    try {
      engine = new GameEngine(
        el,
        {
          onHudUpdate: (snapshot) => setHud(snapshot),
          onRunEnd: (runSummary) => setSummary(runSummary),
          onContextLost: () => setContextLost(true),
        },
        autostart,
      );
      engineRef.current = engine;
    } catch (err) {
      console.error('Failed to initialize 3D corridor:', err);
      setContextLost(true);
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const ledger: SakshiLedger = engineRef.current?.getEscrowLedger() ?? new SakshiLedger();

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070b12]">
      {/* Isolated WebGL mount container — never unmounted by HUD re-renders */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070b12]/95 text-center p-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-100 mb-2">
              Graphics Context Lost
            </h1>
            <p className="text-sm text-slate-400 mb-5">
              Reload to restore the Nava-Sima 3D corridor.
            </p>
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

      {hud.screen === 'title' && (
        <TitleOverlay onStart={() => engineRef.current?.startGame(true)} />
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
    </main>
  );
}
