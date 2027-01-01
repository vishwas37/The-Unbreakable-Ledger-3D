import React from 'react';
import { GamePhase, HudSnapshot } from '../game/rules';

const guidance: Partial<Record<GamePhase, string>> = {
  [GamePhase.INVESTIGATE_CORRIDOR]: 'ನೋಡ್ ೪೧೨ ತಲುಪಿ',
  [GamePhase.INSPECT_NODE_412]: 'ಬೆರಳಚ್ಚು ಪರಿಶೀಲಿಸಿ',
  [GamePhase.PANIC_LOCKDOWN]: 'ಸ್ಕ್ಯಾನರ್ ಒಡೆಯಿರಿ',
  [GamePhase.TRACE_PLOT_9E]: 'ವಿದ್ಯುತ್ ಮಾರ್ಗವನ್ನು ಅನುಸರಿಸಿ',
  [GamePhase.RAID_SERVER_RACK]: 'ಕಿತ್ತಳೆ ಬಣ್ಣದ ತಂತಿ ಎಳೆಯಿರಿ',
  [GamePhase.QUORUM_FINALE]: 'ಸಾಕ್ಷ್ಯದ ಭವಿಷ್ಯವನ್ನು ನಿರ್ಧರಿಸಿ',
};

interface GameHUDProps {
  hud: HudSnapshot;
  onToggleAudit: () => void;
  onToggleFlashlight: () => void;
  onToggleTerminal: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  onToggleAudit,
  onToggleFlashlight,
  onToggleTerminal,
  onToggleMute,
  onTogglePause,
  onRestart,
}) => {
  const crimson = hud.ledgerStatus === 'CRIMSON_LOCKED';
  const showLockdown = hud.phase === GamePhase.PANIC_LOCKDOWN;
  const showPurge = hud.phase === GamePhase.RAID_SERVER_RACK;
  const bars = Math.ceil((hud.signalStrength / 100) * 4);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Exposure vignette when caught in Nair's SUV headlights */}
      {hud.exposure > 2 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-100"
          style={{
            opacity: Math.min(0.85, hud.exposure / 100),
            background:
              'radial-gradient(circle at center, rgba(239,68,68,0) 42%, rgba(220,38,38,0.52) 100%)',
          }}
        />
      )}

      {/* Subtle Audit Vision edge tint */}
      {hud.auditVision && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(16,185,129,0.22)',
          }}
        />
      )}

      {/* Top Perimeter Row (Left Telemetry Cluster + Right Objective & Utility Icons) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Compact Telemetry Strip (World-matched slate surface, zero backdrop-blur) */}
        <div
          className="px-4 py-2.5 flex items-center gap-5 border border-slate-400/20"
          style={{ backgroundColor: 'rgba(8, 13, 22, 0.84)' }}
          data-testid="hud-telemetry"
        >
          {/* Sakshi Quorum */}
          <div>
            <div className="text-[10px] font-mono-tech tracking-[0.14em] text-slate-400 uppercase">
              Sakshi Quorum
            </div>
            <div
              className={`text-xl font-display font-bold leading-tight tabular-nums ${
                crimson ? 'text-red-400' : 'text-emerald-400'
              }`}
              data-testid="hud-quorum"
            >
              {hud.votes}/{hud.totalNodes}
            </div>
          </div>

          <div className="h-7 w-px bg-slate-600/40" aria-hidden="true" />

          {/* Lamp Wattage */}
          <div>
            <div className="text-[10px] font-mono-tech tracking-[0.14em] text-slate-400 uppercase">
              Lamp Grid
            </div>
            <div
              className={`text-xl font-display font-bold leading-tight tabular-nums ${
                hud.lampWattage >= 85 ? 'text-sky-200' : 'text-amber-300'
              }`}
              data-testid="hud-wattage"
            >
              {hud.lampWattage}W
            </div>
          </div>

          <div className="h-7 w-px bg-slate-600/40" aria-hidden="true" />

          {/* RF Signal */}
          <div>
            <div className="text-[10px] font-mono-tech tracking-[0.14em] text-slate-400 uppercase">
              RF Signal
            </div>
            <div className="flex items-end gap-1 h-[22px] pt-1" aria-label={`RF Signal ${hud.signalStrength}%`}>
              {[1, 2, 3, 4].map((idx) => (
                <span
                  key={idx}
                  className={`w-1.5 transition-colors ${
                    idx <= bars
                      ? hud.signalStrength < 35
                        ? 'bg-red-400'
                        : 'bg-slate-100'
                      : 'bg-slate-600/45'
                  }`}
                  style={{ height: `${idx * 4 + 2}px` }}
                />
              ))}
              <span
                className={`ml-1.5 text-xs font-mono-tech tabular-nums leading-none ${
                  hud.signalStrength < 35 ? 'text-red-400' : 'text-slate-300'
                }`}
                data-testid="hud-signal"
              >
                {hud.signalStrength}%
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right Objective + Compact Utility Icon Controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Toggle Audit Vision (Tab)"
              title="Audit Vision (Tab)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAudit();
              }}
              className={`w-9 h-9 flex items-center justify-center border cursor-pointer transition-colors ${
                hud.auditVision
                  ? 'border-emerald-400 text-emerald-300 bg-emerald-950/80'
                  : 'border-slate-500/35 text-slate-200 hover:border-slate-300/60'
              }`}
              style={hud.auditVision ? undefined : { backgroundColor: 'rgba(8, 13, 22, 0.84)' }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                <circle cx="12" cy="12" r="2.8" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Toggle Flashlight (F)"
              title="Flashlight (F)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFlashlight();
              }}
              className={`w-9 h-9 flex items-center justify-center border cursor-pointer transition-colors ${
                hud.flashlightOn
                  ? 'border-sky-300/70 text-sky-200 bg-sky-950/75'
                  : 'border-slate-500/35 text-slate-400 hover:text-slate-200'
              }`}
              style={hud.flashlightOn ? undefined : { backgroundColor: 'rgba(8, 13, 22, 0.84)' }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Open Ledger Terminal (T)"
              title="Ledger Terminal (T)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTerminal();
              }}
              className={`w-9 h-9 flex items-center justify-center border cursor-pointer transition-colors ${
                hud.terminalOpen
                  ? 'border-amber-300 text-amber-200 bg-amber-950/80'
                  : 'border-slate-500/35 text-slate-200 hover:border-slate-300/60'
              }`}
              style={hud.terminalOpen ? undefined : { backgroundColor: 'rgba(8, 13, 22, 0.84)' }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="4" width="18" height="16" rx="1" />
                <path d="m7 10 3 2.5L7 15M12 15h5" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
              title="Mute / Unmute (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 flex items-center justify-center border border-slate-500/35 text-slate-200 hover:border-slate-300/60 cursor-pointer transition-colors"
              style={{ backgroundColor: 'rgba(8, 13, 22, 0.84)' }}
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                  <path d="m16 9 5 6M21 9l-5 6" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
                </svg>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart (R)"
              title="Restart (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-9 h-9 flex items-center justify-center border border-slate-500/35 text-slate-200 hover:border-slate-300/60 cursor-pointer transition-colors"
              style={{ backgroundColor: 'rgba(8, 13, 22, 0.84)' }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause (P)"
              title="Pause (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-9 h-9 flex items-center justify-center border border-slate-500/35 text-slate-200 hover:border-slate-300/60 cursor-pointer transition-colors"
              style={{ backgroundColor: 'rgba(8, 13, 22, 0.84)' }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="6" y="5" width="4" height="14" />
                <rect x="14" y="5" width="4" height="14" />
              </svg>
            </button>
          </div>

          {/* Objective line & live distance */}
          <div
            className="px-3.5 py-2 border border-slate-400/20 text-right max-w-xs"
            style={{ backgroundColor: 'rgba(8, 13, 22, 0.84)' }}
          >
            <div className="text-[10px] font-mono-tech tracking-[0.14em] text-amber-300/90 uppercase">
              {hud.goalLabel} · {hud.distanceToGoal}m
            </div>
            <div className="text-xs text-slate-100 leading-snug mt-0.5" data-testid="hud-objective">
              <div lang="kn" className="text-sm text-amber-100">{guidance[hud.phase]}</div>
              {hud.objective}
            </div>
          </div>

          {/* Active Lockdown / Purge Countdown */}
          {showLockdown && (
            <div
              className="px-3.5 py-1.5 border border-red-500/75 text-red-200 font-mono-tech text-sm font-semibold tabular-nums"
              style={{ backgroundColor: 'rgba(54, 12, 16, 0.9)' }}
              data-testid="hud-timer"
            >
              Lockdown {hud.lockdownTimer.toFixed(1)}s
            </div>
          )}

          {showPurge && (
            <div
              className="px-3.5 py-1.5 border border-amber-500/75 text-amber-200 font-mono-tech text-sm font-semibold tabular-nums"
              style={{ backgroundColor: 'rgba(48, 28, 8, 0.9)' }}
              data-testid="hud-purge"
            >
              Purge {Math.round(hud.purgeProgress)}%
            </div>
          )}
        </div>
      </div>

      {/* Bottom Area: Toast / Context Interact Prompt / Audit Badge */}
      <div className="flex flex-col items-center gap-2 pb-1">
        {hud.prompt && (
          <div
            className="px-5 py-2 border border-sky-300/75 text-sky-100 font-display font-semibold text-sm tracking-wide"
            style={{ backgroundColor: 'rgba(6, 16, 28, 0.92)' }}
            data-testid="hud-prompt"
          >
            {hud.prompt}
          </div>
        )}

        {!hud.prompt && hud.toastText && (
          <div
            className="px-4 py-1.5 text-xs text-slate-200/95 hud-text-shadow"
            style={{ backgroundColor: 'rgba(8, 13, 22, 0.72)' }}
          >
            {hud.toastText}
          </div>
        )}

        <div className="w-full flex items-end justify-between text-[11px] font-mono-tech text-slate-300/80 hud-text-shadow">
          <span>
            {hud.crouching ? 'Crouched' : 'Standing'} · {hud.flashlightOn ? 'Torch On' : 'Torch Off'}
            {hud.exposure > 0 ? ` · Exposure ${hud.exposure}%` : ''}
          </span>
          {hud.exposure > 0 && !hud.crouching && (
            <span className="text-amber-200">[C] Duck behind cover · <span lang="kn">ಮರೆಯಲ್ಲಿ ಕುಳಿತುಕೊಳ್ಳಿ</span></span>
          )}
          {hud.auditVision && (
            <span className="text-emerald-300 font-medium" data-testid="hud-audit-active">
              Audit Vision Active
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
