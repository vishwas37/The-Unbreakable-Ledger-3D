import React from 'react';

interface TitleOverlayProps {
  onStory: () => void;
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onStart, onStory }) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-14 overflow-y-auto gap-6"
      style={{
        background:
          'linear-gradient(108deg, rgba(6,10,18,0.88) 0%, rgba(6,10,18,0.52) 44%, rgba(6,10,18,0.08) 78%, rgba(6,10,18,0.32) 100%)',
      }}
    >
      {/* Top-Left Negative Space Title Lockup */}
      <div className="max-w-2xl pt-4 md:pt-8 pointer-events-auto">
        <div className="flex items-center gap-2 text-xs font-mono-tech tracking-[0.18em] text-amber-300/90 mb-5 hud-text-shadow">
          <span>Nava-Sima · <span lang="kn">ನವಸೀಮೆ</span></span>
          <span aria-hidden="true">·</span>
          <span>Sector 4</span>
          <span aria-hidden="true">·</span>
          <span>23:15 IST</span>
        </div>

        {/* Custom Inline SVG Emblem & Title Lockup */}
        <div className="mb-4">
          <svg
            viewBox="0 0 420 56"
            className="w-64 md:w-80 h-auto mb-3"
            aria-hidden="true"
          >
            <rect x="0" y="6" width="44" height="44" fill="none" stroke="#e2e8f0" strokeWidth="1.75" />
            <rect x="8" y="14" width="12" height="12" fill="#10b981" />
            <rect x="24" y="14" width="12" height="12" fill="#f59e0b" />
            <rect x="8" y="30" width="12" height="12" fill="#334155" />
            <rect x="24" y="30" width="12" height="12" fill="#ef4444" />
            <line x1="58" y1="28" x2="210" y2="28" stroke="#64748b" strokeWidth="1" />
            <text
              x="222"
              y="33"
              fill="#cbd5e1"
              fontSize="13"
              fontFamily="IBM Plex Mono, monospace"
              letterSpacing="2.4"
            >
              BLOCK 0x9F4A
            </text>
          </svg>

          <h1
            className="font-display font-bold text-slate-50 tracking-tight leading-[1.02] hud-text-shadow"
            style={{ fontSize: 'clamp(2.4rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
          >
            The Unbreakable Ledger
          </h1>
          <p lang="kn" className="text-amber-300 text-xl mt-2">ಅಳಿಸಲಾಗದ ದಾಖಲೆ</p>
        </div>

        <p className="text-sm md:text-base text-slate-300/95 max-w-md leading-relaxed mb-8 hud-text-shadow">
          Ananya is missing. You have one night to find her and a ledger that could save 312 families or give them away. Three decisions. Five endings.
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-sm tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            Enter Corridor · <span lang="kn">ಪ್ರವೇಶಿಸಿ</span>
          </button>
          <button type="button" onClick={onStory}
            className="px-6 py-3 border border-emerald-300 text-emerald-200 bg-slate-950/65 hover:bg-slate-800 font-display font-semibold text-sm uppercase tracking-wider cursor-pointer">
            Story mode · Untimed
          </button>
        </div>
      </div>

      {/* Bottom Single-Line Control Hint */}
      <div className="flex items-center justify-between text-xs font-mono-tech text-slate-300/85 hud-text-shadow">
        <p className="tracking-wide">
          WASD Move · Mouse Look · Shift Sprint · C Crouch · F Flashlight · Tab Audit Vision · E Interact · Space Smash
        </p>
      </div>
    </div>
  );
};
