import type { CaseFile } from './story';

export enum GamePhase {
  INVESTIGATE_CORRIDOR = 'INVESTIGATE_CORRIDOR',
  INSPECT_NODE_412 = 'INSPECT_NODE_412',
  PANIC_LOCKDOWN = 'PANIC_LOCKDOWN',
  TRACE_PLOT_9E = 'TRACE_PLOT_9E',
  RAID_SERVER_RACK = 'RAID_SERVER_RACK',
  QUORUM_FINALE = 'QUORUM_FINALE',
  SETTLED = 'SETTLED',
  VICTORY = 'VICTORY',
  DEFEAT = 'DEFEAT',
}

export type AppScreen = 'title' | 'playing' | 'paused' | 'decision' | 'gameover';

export type DefeatReason = 'lockdown' | 'purge' | 'exposed' | null;

export type LedgerStatus = 'GREEN' | 'AMBER' | 'CRIMSON_LOCKED';

export interface RuralTrustee {
  id: number;
  district: string;
  keyHash: string;
  latencyMs: number;
}

export const RURAL_TRUSTEES: RuralTrustee[] = [
  { id: 19, district: 'Tumakuru', keyHash: '0x7C4E..A912', latencyMs: 38 },
  { id: 24, district: 'Mandya', keyHash: '0x3B10..F8D4', latencyMs: 42 },
  { id: 31, district: 'Kolar', keyHash: '0xD2A9..11CE', latencyMs: 29 },
  { id: 37, district: 'Chikkaballapur', keyHash: '0x88F1..40B7', latencyMs: 34 },
];

export const BASE_HONEST_NODES = 18;
export const TOTAL_SAKSHI_NODES = 42;
export const QUORUM_THRESHOLD = 22;
export const LOCKDOWN_DURATION_S = 90.0;
export const PURGE_START_PERCENT = 44.0;
export const PURGE_RATE_PER_SEC = 1.15; // ~48s from 44% to 100% once player enters Plot 9-E
export const RF_JAMMER_RADIUS = 14.0;
export const LAMP_TRIGGER_RADIUS = 7.0;

export class SakshiLedger {
  public readonly totalNodes = TOTAL_SAKSHI_NODES;
  public readonly quorumNeeded = QUORUM_THRESHOLD;
  public blockHash = '0x9F4A7D21';
  public status: LedgerStatus = 'GREEN';
  public localKeyNodes: Set<number> = new Set();

  reset(): void {
    this.blockHash = '0x9F4A7D21';
    this.status = 'GREEN';
    this.localKeyNodes.clear();
  }

  activateLocalKey(nodeId: number): void {
    this.localKeyNodes.add(nodeId);
    if (this.getVotesForBreach() >= this.quorumNeeded) {
      this.status = 'CRIMSON_LOCKED';
      this.blockHash = '0xE71C0B94';
    } else if (this.localKeyNodes.size > 0) {
      this.status = 'AMBER';
    }
  }

  activateAllRuralTrustees(): void {
    for (const t of RURAL_TRUSTEES) {
      this.activateLocalKey(t.id);
    }
  }

  getVotesForBreach(): number {
    return Math.min(this.totalNodes, BASE_HONEST_NODES + this.localKeyNodes.size);
  }

  getCloudNodesHeld(): number {
    return this.status === 'CRIMSON_LOCKED' ? 20 : 22;
  }

  isLockedCrimson(): boolean {
    return this.getVotesForBreach() >= this.quorumNeeded;
  }
}

export interface EscrowLogEntry {
  timestamp: string;
  node: string;
  event: string;
  hash: string;
  tone: 'neutral' | 'amber' | 'crimson' | 'emerald';
}

export function buildEscrowLog(
  phase: GamePhase,
  ledger: SakshiLedger,
  hasSmearClue: boolean,
  scannerSmashed: boolean,
  cablePulled: boolean,
  nvmeCollected: boolean,
): EscrowLogEntry[] {
  const entries: EscrowLogEntry[] = [
    {
      timestamp: '23:14:02',
      node: 'CLAUSE-11C',
      event: 'Managed-hosting failover active: 22/42 cloud custody',
      hash: '0x9F4A..31E0',
      tone: 'emerald',
    },
    {
      timestamp: '23:15:18',
      node: 'BESCOM-G4',
      event: 'Baseline corridor draw 40W sodium-amber nominal',
      hash: '0x4B02..88AC',
      tone: 'neutral',
    },
    {
      timestamp: '23:15:44',
      node: 'ESCROW-00',
      event: 'NODE_ZERO_ESCROW sealed pending optical verification',
      hash: '0xA19D..04F7',
      tone: 'amber',
    },
  ];

  if (hasSmearClue || phase !== GamePhase.INVESTIGATE_CORRIDOR) {
    entries.push({
      timestamp: '23:16:09',
      node: 'NODE-412',
      event: 'Drag-smear anomaly detected on quartz thumb-scanner',
      hash: '0x5E2C..B173',
      tone: 'amber',
    });
  }

  if (phase === GamePhase.PANIC_LOCKDOWN || scannerSmashed) {
    entries.push({
      timestamp: '23:16:21',
      node: 'NODE-412',
      event: 'Panic bar depressed — 90s biometric lockdown armed',
      hash: '0xFF01..C9A2',
      tone: 'crimson',
    });
  }

  if (scannerSmashed) {
    entries.push({
      timestamp: '23:16:34',
      node: 'NODE-412',
      event: 'Optical quartz pad fractured — forced clear aborted',
      hash: '0x82D1..77F0',
      tone: 'amber',
    });
  }

  if (
    phase === GamePhase.RAID_SERVER_RACK ||
    phase === GamePhase.QUORUM_FINALE ||
    cablePulled
  ) {
    entries.push({
      timestamp: '23:17:52',
      node: 'PLOT-9E',
      event: 'Unauthorized 110W feeder trace confirmed at pump house',
      hash: '0x110W..9E07',
      tone: 'amber',
    });
  }

  if (cablePulled) {
    entries.push({
      timestamp: '23:18:19',
      node: 'PLOT-9E',
      event: 'Orange UPS master feed severed — purge halted before 100%',
      hash: '0x0000..UPSX',
      tone: 'amber',
    });
  }

  if (nvmeCollected && !ledger.isLockedCrimson()) {
    entries.push({
      timestamp: '23:18:44', node: 'PLOT-9E',
      event: 'Drive extracted · no trustee broadcast', hash: ledger.blockHash, tone: 'amber',
    });
  }
  if (ledger.isLockedCrimson()) {
    entries.push({
      timestamp: '23:18:45',
      node: 'SAKSHI-42',
      event: 'Block 0xE71C0B94 broadcast across 4 rural trustee keys',
      hash: '0xE71C..0B94',
      tone: 'crimson',
    });
    entries.push({
      timestamp: '23:18:46',
      node: 'QUORUM',
      event: `Consensus ${ledger.getVotesForBreach()}/42 CRIMSON LOCK — Sovereign bond halted`,
      hash: '0xLOCK..4222',
      tone: 'crimson',
    });
  }

  return entries;
}

export function computeSignalStrength(distToJammer: number, radius = RF_JAMMER_RADIUS): number {
  if (distToJammer >= radius) return 100;
  if (distToJammer <= 2.5) return 0;
  const t = (distToJammer - 2.5) / (radius - 2.5);
  return Math.round(Math.max(0, Math.min(100, t * t * 100)));
}

export function computeLampTargetWattage(distToLamp: number, radius = LAMP_TRIGGER_RADIUS): {
  detected: boolean;
  targetWatt: number;
  targetIntensity: number;
} {
  const detected = distToLamp < radius;
  return {
    detected,
    targetWatt: detected ? 110 : 40,
    targetIntensity: detected ? 64 : 20,
  };
}

export function getObjectiveText(phase: GamePhase): string {
  switch (phase) {
    case GamePhase.INVESTIGATE_CORRIDOR:
      return 'Follow the blue tin corridor east to Node 412';
    case GamePhase.INSPECT_NODE_412:
      return 'Inspect the thumb smear at Node 412 [E]';
    case GamePhase.PANIC_LOCKDOWN:
      return 'Smash the quartz scanner [Space] before lockdown ends';
    case GamePhase.TRACE_PLOT_9E:
      return 'Follow the 110W conduit north to Plot 9-E Pump House';
    case GamePhase.RAID_SERVER_RACK:
      return 'Yank the orange UPS cable [E] before purge reaches 100%';
    case GamePhase.QUORUM_FINALE:
      return 'Collect the NVMe sled [E] and decide its fate';
    case GamePhase.SETTLED:
      return 'No quorum — bond sale proceeds';
    case GamePhase.VICTORY:
      return 'Quorum locked 22/42 — Block 0xE71C immutable';
    case GamePhase.DEFEAT:
      return 'Containment failed — retry corridor sweep';
  }
}

export interface HudSnapshot {
  screen: AppScreen;
  phase: GamePhase;
  auditVision: boolean;
  flashlightOn: boolean;
  crouching: boolean;
  muted: boolean;
  terminalOpen: boolean;
  lampWattage: number;
  signalStrength: number;
  exposure: number; // 0..100
  lockdownTimer: number;
  purgeProgress: number; // 0..100
  votes: number;
  totalNodes: number;
  caseFile: CaseFile;
  ledgerStatus: LedgerStatus;
  blockHash: string;
  objective: string;
  prompt: string;
  pointerLocked: boolean;
  elapsedTime: number;
  defeatReason: DefeatReason;
  hasSmearClue: boolean;
  scannerSmashed: boolean;
  cablePulled: boolean;
  nvmeCollected: boolean;
  toastText: string;
  distanceToGoal: number;
  goalLabel: string;
  activatedTrustees: number[];
}

export interface RunSummary {
  victory: boolean;
  defeatReason: DefeatReason;
  elapsedTime: number;
  votes: number;
  totalNodes: number;
  caseFile: CaseFile;
  peakWattage: number;
  peakExposure: number;
  purgePercentAtEnd: number;
  blockHash: string;
  objectivesDone: number;
  objectivesTotal: number;
}
