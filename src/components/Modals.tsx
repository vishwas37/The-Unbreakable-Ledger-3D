import React from 'react';
import {
  buildEscrowLog,
  HudSnapshot,
  RURAL_TRUSTEES,
  RunSummary,
  SakshiLedger,
} from '../game/rules';

interface TerminalOverlayProps {
  hud: HudSnapshot;
  ledger: SakshiLedger;
  onClose: () => void;
}

export const TerminalOverlay: React.FC<TerminalOverlayProps> = ({ hud, ledger, onClose }) => {
  const entries = buildEscrowLog(
    hud.phase,
    ledger,
    hud.hasSmearClue,
    hud.scannerSmashed,
    hud.cablePulled,
    hud.nvmeCollected,
  );

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 8, 14, 0.78)' }}
      role="dialog"
      aria-label="Sakshi Escrow Ledger Terminal"
    >
      <div
        className="w-full max-w-2xl border border-slate-500/40 text-slate-100"
        style={{ backgroundColor: 'rgba(10, 16, 26, 0.96)' }}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-600/35">
          <div>
            <h2 className="font-display font-bold text-lg tracking-wide text-slate-50">
              Sakshi Ledger · NODE_ZERO_ESCROW
            </h2>
            <p className="text-xs font-mono-tech text-slate-400">
              Block {hud.blockHash} · Consensus {hud.votes}/{hud.totalNodes} · {hud.ledgerStatus.replace('_', ' ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-mono-tech border border-slate-500/50 text-slate-200 hover:border-slate-300 cursor-pointer"
          >
            Close [T]
          </button>
        </div>

        {/* Rural Trustee Nodes */}
        <div className="px-5 py-3.5 border-b border-slate-600/30">
          <div className="text-[11px] font-mono-tech text-slate-400 mb-2.5 uppercase tracking-wider">
            Rural Trustee Failover Keys (Clause 11c)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {RURAL_TRUSTEES.map((node) => {
              const active = hud.activatedTrustees.includes(node.id);
              return (
                <div
                  key={node.id}
                  className={`px-3 py-2 border ${
                    active
                      ? 'border-red-500/70 bg-red-950/40'
                      : 'border-slate-600/35 bg-slate-900/50'
                  }`}
                >
                  <div className="text-xs font-display font-semibold text-slate-100">
                    Node {node.id}
                  </div>
                  <div className="text-[11px] text-slate-400">{node.district}</div>
                  <div
                    className={`text-[10px] font-mono-tech mt-1 ${
                      active ? 'text-red-300' : 'text-emerald-300/80'
                    }`}
                  >
                    {active ? 'KEY LOCKED' : 'CLOUD HELD'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Event Log */}
        <div className="px-5 py-3.5 max-h-64 overflow-y-auto ledger-scroll space-y-2">
          {entries.map((e, i) => (
            <div
              key={`${e.node}-${i}`}
              className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 text-xs font-mono-tech pb-2 border-b border-slate-700/35 last:border-b-0 last:pb-0"
            >
              <div className="flex items-baseline gap-2.5 min-w-0">
                <span className="text-slate-500 shrink-0">{e.timestamp}</span>
                <span
                  className={`shrink-0 ${
                    e.tone === 'crimson'
                      ? 'text-red-400'
                      : e.tone === 'amber'
                        ? 'text-amber-300'
                        : e.tone === 'emerald'
                          ? 'text-emerald-400'
                          : 'text-slate-300'
                  }`}
                >
                  {e.node}
                </span>
                <span className="text-slate-200 truncate sm:whitespace-normal">{e.event}</span>
              </div>
              <span className="text-slate-500 shrink-0 text-[11px]">{e.hash}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({ onResume, onRestart, onTitle }) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center p-4"
    style={{ backgroundColor: 'rgba(4, 8, 14, 0.78)' }}
    role="dialog"
    aria-label="Paused"
  >
    <div
      className="w-full max-w-sm border border-slate-500/40 p-7 text-center"
      style={{ backgroundColor: 'rgba(10, 16, 26, 0.96)' }}
    >
      <h2 className="font-display font-bold text-2xl tracking-wide text-slate-50 mb-1.5">
        Corridor Paused
      </h2>
      <p className="text-xs text-slate-400 mb-6 font-mono-tech">
        Sector 4 simulation suspended
      </p>
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-sm tracking-wider uppercase cursor-pointer"
        >
          Resume
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 border border-slate-500/50 hover:border-slate-300 text-slate-100 font-display font-medium text-sm tracking-wider uppercase cursor-pointer"
        >
          Restart
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="w-full py-2 text-slate-400 hover:text-slate-200 font-mono-tech text-xs cursor-pointer"
        >
          Return to Title
        </button>
      </div>
    </div>
  </div>
);

interface EndModalProps {
  summary: RunSummary;
  onReplay: () => void;
  onTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({ summary, onReplay, onTitle }) => {
  const mins = Math.floor(summary.elapsedTime / 60);
  const secs = Math.floor(summary.elapsedTime % 60);
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  const defeatLabel =
    summary.defeatReason === 'lockdown'
      ? 'Lockdown timer expired before scanner smash.'
      : summary.defeatReason === 'purge'
        ? 'Plot 9-E completed escrow purge before power cut.'
        : 'Caught in Directorate SUV spotlight and RF jammer.';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 8, 14, 0.84)' }}
      role="dialog"
      aria-label={summary.victory ? 'Crimson Lock Complete' : 'Containment Failed'}
    >
      <div
        className={`w-full max-w-md border p-7 ${
          summary.victory ? 'border-red-500/65' : 'border-slate-500/45'
        }`}
        style={{ backgroundColor: 'rgba(10, 14, 22, 0.96)' }}
      >
        <div
          className={`text-[11px] font-mono-tech tracking-[0.16em] uppercase mb-1.5 ${
            summary.victory ? 'text-red-400' : 'text-amber-300'
          }`}
        >
          {summary.victory ? 'Block 0xE71C Immutable' : 'Run Terminated'}
        </div>
        <h2 className="font-display font-bold text-3xl text-slate-50 mb-2">
          {summary.victory ? 'Crimson Lock Achieved' : 'Signal Intercepted'}
        </h2>
        <p className="text-sm text-slate-300 mb-6">
          {summary.victory
            ? 'All four rural trustee keys signed before dawn. The sovereign bond halt is permanent across Sakshi.'
            : defeatLabel}
        </p>

        <div className="grid grid-cols-3 gap-3 mb-7 pt-4 border-t border-slate-700/60">
          <div>
            <div className="text-[10px] font-mono-tech text-slate-400 uppercase">Clear Time</div>
            <div className="text-xl font-display font-bold text-slate-100 tabular-nums mt-0.5">
              {timeStr}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono-tech text-slate-400 uppercase">Quorum</div>
            <div
              className={`text-xl font-display font-bold tabular-nums mt-0.5 ${
                summary.victory ? 'text-red-400' : 'text-slate-100'
              }`}
            >
              {summary.votes}/{summary.totalNodes}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono-tech text-slate-400 uppercase">Objectives</div>
            <div className="text-xl font-display font-bold text-slate-100 tabular-nums mt-0.5">
              {summary.objectivesDone}/{summary.objectivesTotal}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onReplay}
            className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-sm tracking-wider uppercase cursor-pointer"
          >
            {summary.victory ? 'Play Again' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="px-4 py-2.5 border border-slate-500/50 hover:border-slate-300 text-slate-200 font-display text-sm uppercase cursor-pointer"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};
