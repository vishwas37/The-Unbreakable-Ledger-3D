import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';
import { CaseFile, Choice, ClosedCase, decide, epilogue, newCase, OpenCase, scene, trail } from '../game/story';
import { BASE_HONEST_NODES, QUORUM_THRESHOLD, TOTAL_SAKSHI_NODES } from '../game/rules';
import './case.css';

function Skyline({dawn}: {dawn: boolean}) {
  return (
    <svg className="skyline" viewBox="0 0 800 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="sky" cx=".68" cy=".9" r=".62">
          <stop stopColor="currentColor" stopOpacity=".8" />
          <stop offset=".57" stopColor="#255064" stopOpacity=".62" />
          <stop offset="1" stopColor="#0e1b2b" />
        </radialGradient>
        <pattern id="rain" width="73" height="61" patternUnits="userSpaceOnUse">
          <path d="M8 6l-4 11m52 9-6 17M33 50l-2 6M20 22l-1 4m47 21-4 11" stroke="#b7edff" opacity=".25" />
        </pattern>
      </defs>
      <path fill="url(#sky)" d="M0 0h800v126H0z"/>
      <circle cx="545" cy={dawn ? 87 : 48} r={dawn ? 46 : 22} fill={dawn ? 'currentColor' : '#d9f2e8'}/>
      <path fill="#152938" opacity=".85" d="M0 80H68V41h36v29h28V60h22v18h89V51h25v24h44V60h61v33h78V69h32v25h25V80h15v14h55V52h24v26h61V61h58v14h79v51H0z"/>
      <g fill="#091423">
        <path d="M0 48h56v13h29v29h79V78h56v27h59V82h17V70h21v12h12v21h105V89h74v22h72V82h54V64h54v16h54V44h58v82H0z"/>
        <path d="M354 109V83h15V71h8V58q2-10 9-11 6 1 8 11v13h8v12h15v26zM380 48l6-14 6 14z"/>
        <path d="M0 108h800v18H0z"/>
      </g>
      <g stroke="#ffcd84" strokeWidth="4" strokeDasharray="4 6">
        <path d="M372 84h29m-40 10h50m-240-7h36m381 5h39m16-18h24m-214 25h30m-196-8h34"/>
      </g>
      <g stroke="#050e18" fill="none">
        <path d="M146 126V0m467 126V0M127 13h40m427 5h38" strokeWidth="5"/>
        <path d="M-5 39Q56 48 146 11Q354 89 613 17Q703 49 810 24M-5 8Q52 46 146 16Q353 115 613 21Q720 66 810 32"/>
        <path d="M257 126V40l10-9h28m381 95V42l10-9h28" strokeWidth="4"/>
      </g>
      <path d="M276 33h19m400 2h19" stroke="#ffcb74" strokeWidth="4"/>
      {!dawn && <path fill="url(#rain)" d="M0 0h800v126H0z"/>}
    </svg>
  );
}

function Frame({file, accent, children, label, onTitle}: {
  file: CaseFile; accent: string; children: ReactNode; label: string; onTitle?: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const history = trail(file);
  const closed = file.stage === 'closed';
  useEffect(() => {
    panel.current?.focus({preventScroll:true});
    panel.current?.scrollTo(0, 0);
  }, [file.stage]);
  return (
    <div className="case-screen" style={{'--ink':accent} as CSSProperties} ref={panel}
         role="dialog" aria-modal="true" aria-labelledby="chapter" tabIndex={-1}>
      <article className="case-sheet">
        <header className="case-meta">
          <span>◈ Sakshi &nbsp; / &nbsp; {label}</span>
          {onTitle && <button onClick={onTitle}>Exit to title</button>}
        </header>
        <Skyline dawn={closed}/>
        <div className="case-body">
          {children}
          {!!history.length && <p className="case-trail">{history.join('  →  ')}</p>}
        </div>
      </article>
    </div>
  );
}

export function DecisionPanel({file, onChoose, onTitle}: {
  file: OpenCase; onChoose: (action:Choice) => void; onTitle?: () => void;
}) {
  const [selected, select] = useState<Choice | null>(null);
  const chapter = scene(file, !!onTitle);
  const confirm = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === '1' || e.key === '2') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
        select(chapter.options[Number(e.key)-1].id);
        confirm.current?.scrollIntoView({block:'nearest'});
      }
      if (e.key === 'Enter' && (e.repeat || !(e.target instanceof HTMLButtonElement))) {
        e.preventDefault();
        if (!e.repeat && selected) onChoose(selected);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [chapter, selected, onChoose]);
  return (
    <Frame file={file} accent="#69e4c0" label={onTitle ? 'Story mode' : 'Corridor paused'} onTitle={onTitle}>
      <p className="case-place">0{chapter.number} / 03 &nbsp;·&nbsp; {chapter.location}</p>
      <h1 id="chapter">{chapter.title}</h1>
      <p>{chapter.body}</p>
      <div className="case-options">
        {chapter.options.map(({id,title,consequence},i) => (
          <button key={id} aria-pressed={selected === id} onClick={() => select(id)}>
            <strong><kbd>{i+1}</kbd>{title}</strong>
            <span>{consequence}</span>
          </button>
        ))}
      </div>
      <div className="case-actions">
        <span>{onTitle ? 'Untimed · Five endings' : 'Time stops while you decide'}</span>
        <button className="commit" ref={confirm} disabled={!selected} onClick={() => selected && onChoose(selected)}>
          Confirm choice →
        </button>
      </div>
    </Frame>
  );
}

export function EndingPanel({file, votes, onReplay, onTitle, receipt}: {
  file: ClosedCase; votes: number; onReplay: () => void; onTitle: () => void; receipt?: string;
}) {
  const end = epilogue(file);
  return (
    <Frame file={file} accent={end.colour} label="Epilogue">
      <p className="case-place">{end.time} IST &nbsp;·&nbsp; {end.place}</p>
      <h1 id="chapter">{end.title}</h1>
      <p>{end.story}</p>
      <p className="echo">{end.echo}</p>
      <p className="case-result">{votes}/{TOTAL_SAKSHI_NODES} votes · {votes >= QUORUM_THRESHOLD ? 'Bond halted' : 'Sale proceeds'}{receipt && ' · ' + receipt}</p>
      <div className="case-actions">
        <button onClick={onTitle}>Back to title</button>
        <button className="commit" onClick={onReplay}>Play again ↻</button>
      </div>
    </Frame>
  );
}

export function StoryMode({onTitle}: {onTitle: () => void}) {
  const [file, setFile] = useState<CaseFile>(newCase);
  if (file.stage === 'closed') return (
    <EndingPanel file={file} votes={file.verdict === 'publish' ? QUORUM_THRESHOLD : BASE_HONEST_NODES}
                 onReplay={() => setFile(newCase())} onTitle={onTitle}/>
  );
  return <DecisionPanel key={file.stage} file={file} onTitle={onTitle}
                        onChoose={action => setFile(old => decide(old, action))}/>;
}
