// Each step carries just the decisions already made. The corridor and the
// keyboard-free edition share this state machine and the same five outcomes.
export const REDACTION_SECONDS = 15;
type Register = 'mask' | 'keep';
type Line = 'witness' | 'driver';
type Verdict = 'publish' | 'trade' | 'sign';
export type Choice = Register | Line | Verdict;
export type Ending = 'revolution' | 'whistleblower' | 'compromise' | 'collaborator' | 'martyr';

type Evidence = { register: Register };
type Route = Evidence & { line: Line };
export type ClosedCase = Route & { stage: 'closed'; verdict: Verdict; ending: Ending };
export type OpenCase =
  | { stage: 'register' }
  | (Evidence & { stage: 'line' })
  | (Route & { stage: 'verdict' });
export type CaseFile = OpenCase | ClosedCase;
export const newCase = (): OpenCase => ({stage: 'register'});

export const records: Record<Choice, string> = {
  mask: 'Names erased',
  keep: 'Register intact',
  witness: 'Meera on air',
  driver: 'Getaway arranged',
  publish: 'Evidence released',
  trade: 'Drive exchanged',
  sign: 'Silence signed',
};

export function trail(file: CaseFile): string[] {
  const history = [];
  if ('register' in file) history.push(records[file.register]);
  if ('line' in file) history.push(records[file.line]);
  if ('verdict' in file) history.push(records[file.verdict]);
  return history;
}

export function decide(file: CaseFile, action: Choice): CaseFile {
  switch (file.stage) {
    case 'register':
      if (action === 'mask' || action === 'keep') return {stage:'line', register:action};
      break;
    case 'line':
      if (action === 'witness' || action === 'driver') return {...file, stage:'verdict', line:action};
      break;
    case 'verdict': {
      if (action === 'publish') {
        const ending = file.line === 'witness' ? 'martyr'
          : file.register === 'mask' ? 'whistleblower' : 'revolution';
        return {...file, stage:'closed', verdict:action, ending};
      }
      if (file.line === 'witness' && action === 'trade')
        return {...file, stage:'closed', verdict:action, ending:'compromise'};
      if (file.line === 'driver' && action === 'sign')
        return {...file, stage:'closed', verdict:action, ending:'collaborator'};
      break;
    }
  }
  // Ignore stale input instead of applying it to a later decision.
  return file;
}

interface Option { id: Choice; title: string; consequence: string }
interface Scene {
  number: number;
  location: string;
  title: string;
  body: string;
  options: [Option, Option];
}

export function scene(file: OpenCase, untimed = false): Scene {
  if (file.stage === 'register') return {
    number:1, location:'Node 412 · Biometric archive',
    title:'Whose names survive?',
    body:'You are Kavya, the auditor looking for Ananya. Her thumbprint opens a file linking the morning bond sale to forced evictions. Attached are 312 workers’ names and home addresses. The scanner is about to seal.',
    options:[
      {id:'mask', title:'Erase the names', consequence:`Protect the workers. They lose the only signed list proving who lived here. ${untimed ? 'You may have to rebuild the list from scratch.' : 'Redaction costs ' + REDACTION_SECONDS + ' seconds of lockdown time.'}`},
      {id:'keep', title:'Keep the register', consequence:(untimed ? 'Preserve every signed claim.' : 'Preserve every claim and the full 90 seconds.') + ' Whoever gets the drive will know where every family lives.'},
    ],
  };
  if (file.stage === 'line') return {
    number:2, location:'Plot 9-E · Pump house',
    title:'One call before the power dies.',
    body:(untimed ? 'You smash the scanner, follow the buried cable and cut power to the pump house.' : 'The purge stops.') + ' A live feed shows Ananya in Nair’s van outside. The backup phone has one call left. Her sister Meera is on the night shift at a radio station. Your driver is waiting for a pickup point.',
    options:[
      {id:'witness', title:'Put Meera on air', consequence:'Give Ananya a witness and a chance at an exchange. The live line gives Nair your location. Your driver will leave.'},
      {id:'driver', title:'Call the driver', consequence:'Keep a way out through the service gate. Without a witness, Nair can deny ever holding Ananya.'},
    ],
  };
  const live = file.line === 'witness';
  const evidence = file.register === 'mask' ? 'The names are gone.' : 'All 312 names and addresses are still on the drive.';
  return {
    number:3, location:'Sakshi · Escrow terminal',
    title:'Who gets the drive?',
    body:evidence + (live
      ? ' Meera is recording. Nair blocks the only door. “Give me the drive and your friend walks out. Stay at that terminal and you won’t.”'
      : ' The engine is running outside. Nair offers you a desk at the Directorate if you sign a clean audit. You can hear Ananya knocking against the van door.'),
    options:[
      {id:'publish', title:file.register === 'mask' ? 'Publish the redacted audit' : 'Publish the full archive',
        consequence:'Four trustees will halt the bond at 22 votes.' + (live
          ? ' You must stay in the open until the last signature comes in.'
          : ' You can escape, but Ananya is still in the van.')},
      live
        ? {id:'trade', title:'Trade the drive for Ananya', consequence:'Make Nair release her on air. He keeps the evidence. The bond sale goes ahead.'}
        : {id:'sign', title:'Sign Nair’s clean audit', consequence:'Hand over the evidence and take the job. The sale goes ahead under your name.'},
    ],
  };
}

export function epilogue(file: ClosedCase) {
  const named = file.register === 'keep';
  switch (file.ending) {
    case 'revolution': return {
      title:'The Revolution', colour:'#ff856c', time:'06:12', place:'Mysore Road',
      story:'By sunrise the workers have pinned the register to the depot gates. Three bus depots walk out. You escape in the back seat as the bond sale collapses.',
      echo:'Meera reads Ananya’s name on air, asking for witnesses. The first police vans are already turning into the streets on your list.',
    };
    case 'whistleblower': return {
      title:'The Whistleblower', colour:'#61e1c0', time:'07:40', place:'Bengaluru Press Club',
      story:'A reporter reads the audit into a room full of cameras. The sale is frozen. Nobody can trace the workers from your copy. Nair still denies holding Ananya.',
      echo:'A woman waits for you on the steps, rent receipts in a biscuit tin. “You took my name off the list. How do I prove that was my house?”',
    };
    case 'compromise': return {
      title:'The Compromise', colour:'#ffd083', time:'05:55', place:'Bidadi bus stand',
      story:'Meera makes Nair say Ananya’s name on air. The van doors open. On the first bus home Ananya falls asleep against your shoulder. At nine, the bond will sell.',
      echo:named ? 'Nair kept the register. Your phone lights up with the first photograph of an eviction notice.'
        : 'Nair got a drive without names. Meera starts a new register on the back of a bus timetable.',
    };
    case 'collaborator': return {
      title:'The Collaborator', colour:'#b4baff', time:'09:00', place:'Directorate · Floor 6',
      story:'The minister rings the opening bell. Your signature fills the screen behind him. On your new desk lies a missing-person report for Ananya, stamped “No record of detention.”',
      echo:named ? 'Your first assignment is to match 312 names to the addresses you preserved.'
        : 'The empty register buys the families one more night. Your first assignment is to reconstruct it.',
    };
    case 'martyr': return {
      title:'The Martyr', colour:'#ff91ae', time:'06:30', place:'Community radio · 90.4 FM',
      story:'The fourth signature comes through a second before the shot. The bond is frozen. A crowd surrounds the van and brings Ananya out. On the morning show she reads your last audit aloud.',
      echo:named ? 'She stops before the names. The uncut file is already circulating. Meera spends the morning finding safe rooms for the families.'
        : 'Where the register used to be, Ananya reads a single name. “Kavya. My friend. The one who stayed.”',
    };
  }
}
