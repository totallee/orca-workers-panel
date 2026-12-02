// The panel <-> worker contract, declared once: src/panel.tsx and src/worker.ts both read it.

/** Who the task is waiting on. */
export type Lane = 'running' | 'you' | 'coordinator' | 'done' | 'failed'
export type TaskStatus = 'running' | 'waiting' | 'done' | 'failed'

export type RunInfo = { id: string; objective: string; legacy: boolean }

export type WorkerRow = {
  key: string
  runId: string | null
  title: string
  lane: Lane
  status: TaskStatus
  /** ms since epoch, or null when nothing carries a time. */
  lastActivityAt: number | null
  /** One line: the report's subject, an open question, or the newest output. */
  line: string
  /** The agent's terminal, to jump to its chat; null when Orca no longer lists it. */
  terminalId: string | null
  /** A chat worker: Orca's plugin API cannot focus it, so the row says where to open it. */
  chatWorker: boolean
}

export type Snapshot = {
  /** `orchestration`: CLI task-list/inbox read fine. `agents`: fallback to Orca's agent list. */
  source: 'orchestration' | 'agents'
  /** Why orchestration details are missing, when source is `agents`. */
  note: string | null
  runs: RunInfo[]
  rows: WorkerRow[]
  refreshedAt: number
}

declare module 'orca' {
  interface PluginRequests {
    /** Reads orchestration (read-only CLI) and Orca's agents, answers one row per task. */
    'workers.snapshot': { output: Snapshot }
    /** Shows the worker's chat: focuses its terminal. Nothing is typed or sent. */
    'workers.focus': { input: { terminalId: string }; output: { focused: boolean } }
  }
}
