// Pure logic: validate the orchestration CLI JSON and turn it, plus Orca's agent list, into
// one row per task. No I/O here, so src/model.test.ts covers every branch.
import type { Lane, RunInfo, TaskStatus, WorkerRow } from './protocol'

/** The Orca release the CLI shapes below were recorded from (src/fixtures/*.1.4.286.json). */
export const TESTED_ORCA_VERSION = '1.4.286'

export type OrchTask = {
  id: string
  runId: string
  title: string
  status: string
  dispatchId: string | null
  createdAt: number | null
  completedAt: number | null
  report: { outcome: string | null; subject: string | null; body: string | null } | null
  /**
   * The worker's orchestration handle: `term_…` for a terminal worker (the same id
   * terminal.focus takes), `structworker_…` for a chat worker; null when none is recorded.
   */
  handle: string | null
}

/** A terminal worker's handle is a terminal id Orca can focus. */
export function isTerminalHandle(handle: string | null | undefined): handle is string {
  return typeof handle === 'string' && handle.startsWith('term_')
}

export function isChatHandle(handle: string | null | undefined): boolean {
  return typeof handle === 'string' && handle.startsWith('structworker_')
}

export type OrchMessage = {
  id: string
  type: string
  from: string
  to: string
  subject: string | null
  body: string
  threadId: string | null
  taskId: string | null
  dispatchId: string | null
  createdAt: number | null
  sequence: number
}

export type AgentInfo = {
  /** Null for chat workers: Orca lists them with a session id only. */
  terminalId: string | null
  /** The agent's own session id; the stable identity of a chat worker. */
  sessionId: string | null
  title: string | null
  state: 'working' | 'blocked' | 'waiting' | 'done'
  stateStartedAt: number
  taskTitle: string | null
}

export class ShapeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ShapeError'
  }
}

type Obj = Record<string, unknown>

function isObj(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(o: Obj, key: string, where: string): string {
  const v = o[key]
  if (typeof v !== 'string') throw new ShapeError(`${where}.${key}: expected string`)
  return v
}

function optStr(o: Obj, key: string, where: string): string | null {
  const v = o[key]
  if (v === undefined || v === null) return null
  if (typeof v !== 'string') throw new ShapeError(`${where}.${key}: expected string or null`)
  return v
}

/** Orca writes both `2026-12-01 23:45:10` (UTC, no zone) and ISO strings with `Z`. */
export function parseTime(value: string | null): number | null {
  if (!value) return null
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(' ', 'T')}Z`
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? null : ms
}

/** `{ ok: true, result: X }` around every `--json` answer. */
function unwrap(raw: unknown, what: string): Obj {
  if (!isObj(raw)) throw new ShapeError(`${what}: not an object`)
  if (raw.ok !== true) {
    const err = isObj(raw.error) ? raw.error : {}
    throw new ShapeError(`${what}: ok=false (${String(err.code ?? 'unknown')})`)
  }
  if (!isObj(raw.result)) throw new ShapeError(`${what}: missing result`)
  return raw.result
}

function parseJsonField(text: string | null): Obj | null {
  if (!text) return null
  try {
    const v: unknown = JSON.parse(text)
    return isObj(v) ? v : null
  } catch {
    return null
  }
}

/** `orca orchestration run-list --json` */
export function parseRunList(raw: unknown): RunInfo[] {
  const result = unwrap(raw, 'run-list')
  if (!Array.isArray(result.runs)) throw new ShapeError('run-list.runs: expected array')
  return result.runs.map((r, i) => {
    if (!isObj(r)) throw new ShapeError(`run-list.runs[${i}]: expected object`)
    return {
      id: str(r, 'id', `runs[${i}]`),
      objective: optStr(r, 'objective', `runs[${i}]`) ?? '',
      legacy: r.legacy === true
    }
  })
}

/** `orca orchestration task-list --run <id> --full --json` */
export function parseTaskList(raw: unknown): OrchTask[] {
  const result = unwrap(raw, 'task-list')
  if (!Array.isArray(result.tasks)) throw new ShapeError('task-list.tasks: expected array')
  return result.tasks.map((t, i) => {
    const where = `tasks[${i}]`
    if (!isObj(t)) throw new ShapeError(`${where}: expected object`)
    const report = parseJsonField(optStr(t, 'result', where))
    const fromReport = (key: string) =>
      report && typeof report[key] === 'string' ? (report[key] as string) : null
    return {
      id: str(t, 'id', where),
      runId: str(t, 'run_id', where),
      title: optStr(t, 'display_name', where) ?? str(t, 'task_title', where),
      status: str(t, 'status', where),
      dispatchId: optStr(t, 'dispatch_id', where),
      createdAt: parseTime(optStr(t, 'created_at', where)),
      completedAt: parseTime(optStr(t, 'completed_at', where)),
      report: report
        ? {
            outcome: typeof report.outcome === 'string' ? report.outcome : null,
            subject: typeof report.subject === 'string' ? report.subject : null,
            body: typeof report.body === 'string' ? report.body : null
          }
        : null,
      // In flight: the dispatch assignee. Finished: who completed or reported it.
      handle:
        optStr(t, 'assignee_handle', where) ??
        fromReport('completedBy') ??
        fromReport('reportedBy')
    }
  })
}

/** `orca orchestration inbox --run <id> --full --json` */
export function parseInbox(raw: unknown): OrchMessage[] {
  const result = unwrap(raw, 'inbox')
  if (!Array.isArray(result.messages)) throw new ShapeError('inbox.messages: expected array')
  return result.messages.map((m, i) => {
    const where = `messages[${i}]`
    if (!isObj(m)) throw new ShapeError(`${where}: expected object`)
    const payload = parseJsonField(optStr(m, 'payload', where))
    const seq = m.sequence
    return {
      id: str(m, 'id', where),
      type: str(m, 'type', where),
      from: str(m, 'from_handle', where),
      to: str(m, 'to_handle', where),
      subject: optStr(m, 'subject', where),
      body: optStr(m, 'body', where) ?? '',
      threadId: optStr(m, 'thread_id', where),
      taskId: payload && typeof payload.taskId === 'string' ? payload.taskId : null,
      dispatchId: payload && typeof payload.dispatchId === 'string' ? payload.dispatchId : null,
      createdAt: parseTime(optStr(m, 'created_at', where)),
      sequence: typeof seq === 'number' ? seq : 0
    }
  })
}

/** First non-empty line, trimmed and capped for a one-line description. */
export function firstLine(text: string | null | undefined, max = 140): string {
  if (!text) return ''
  const line = text.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? ''
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

const CHROME = /^[\s─━│┃┌┐└┘├┤┬┴┼╭╮╯╰═║╔╗╚╝▏▕█▔▁·•>❯⎿]*$/
const HINTS = /(esc to interrupt|for shortcuts|bypass permissions|auto-accept|ctrl\+|shift\+tab|⏵⏵)/i

/**
 * The newest line a person would call output, from an agent terminal's tail: Claude Code
 * marks its own lines with ⏺; otherwise skip box drawing, prompts and key hints.
 */
export function lastOutputLine(lines: readonly string[]): string {
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i].trim()
    if (l.startsWith('⏺')) return firstLine(l.replace(/^⏺\s*/, ''))
  }
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i].trim()
    if (l.length < 3 || CHROME.test(l) || HINTS.test(l) || /^[│┃]/.test(l)) continue
    return firstLine(l)
  }
  return ''
}

const LANE_STATUS: Record<Lane, TaskStatus> = {
  running: 'running',
  you: 'waiting',
  coordinator: 'waiting',
  done: 'done',
  failed: 'failed'
}

function newest(...times: (number | null | undefined)[]): number | null {
  const real = times.filter((t): t is number => typeof t === 'number')
  return real.length ? Math.max(...real) : null
}

/** Agent rows by the dispatched task title Orca shows for them (`agents.list` `task.title`). */
export function agentsByTask(agents: readonly AgentInfo[]): Map<string, AgentInfo> {
  const map = new Map<string, AgentInfo>()
  for (const a of agents) {
    if (!a.taskTitle) continue
    const prev = map.get(a.taskTitle)
    if (!prev || a.stateStartedAt > prev.stateStartedAt) map.set(a.taskTitle, a)
  }
  return map
}

function messagesFor(task: OrchTask, messages: readonly OrchMessage[]): OrchMessage[] {
  return messages
    .filter(
      (m) =>
        m.taskId === task.id ||
        (task.dispatchId !== null &&
          (m.dispatchId === task.dispatchId ||
            m.from === task.dispatchId ||
            m.to === `dispatch:${task.dispatchId}`))
    )
    .sort((a, b) => a.sequence - b.sequence)
}

/** A question or escalation from the worker that nothing has answered yet. */
function openQuestion(own: readonly OrchMessage[], task: OrchTask): OrchMessage | null {
  let open: OrchMessage | null = null
  for (const m of own) {
    const fromWorker = m.to.startsWith('run:') && !m.from.startsWith('run:')
    if (fromWorker && (m.type === 'question' || m.type === 'escalation')) open = m
    else if (open && (m.threadId === open.id || m.to === `dispatch:${task.dispatchId}`)) open = null
  }
  return open
}

/**
 * One task's row: which lane it sits in (who it waits on), its status, last activity and
 * one line of what is happening. `output` is the agent terminal's newest line, when read.
 */
export function deriveRow(
  task: OrchTask,
  messages: readonly OrchMessage[],
  agent: AgentInfo | undefined,
  output: string
): WorkerRow {
  const own = messagesFor(task, messages)
  const latest = own[own.length - 1]
  const done = [...own].reverse().find((m) => m.type === 'worker_done')
  const question = openQuestion(own, task)
  // Prefer the handle orchestration recorded; fall back to the last worker who wrote.
  const lastWriter = [...own]
    .reverse()
    .find((m) => m.to.startsWith('run:') && !m.from.startsWith('run:') && !m.from.startsWith('ctx_'))
  const handle = task.handle ?? lastWriter?.from ?? null
  let lane: Lane
  let line: string

  if (task.status === 'completed' || task.status === 'failed') {
    const outcome = task.report?.outcome ?? null
    lane = task.status === 'failed' || outcome === 'failed' ? 'failed' : 'done'
    line = firstLine(task.report?.subject ?? task.report?.body ?? done?.subject ?? done?.body)
  } else if (agent && (agent.state === 'blocked' || agent.state === 'waiting')) {
    lane = 'you'
    line = output || 'Waiting for a permission or confirmation'
  } else if (task.status === 'blocked') {
    lane = 'you'
    line = firstLine(latest?.subject ?? latest?.body) || 'A decision is pending'
  } else if (question) {
    lane = 'coordinator'
    // A question's subject is just "Question"; its body is the question.
    line = firstLine(question.body || question.subject)
  } else if (agent && agent.state === 'working') {
    lane = 'running'
    line = output || firstLine(latest?.subject ?? latest?.body) || 'Running'
  } else if (done) {
    lane = 'coordinator'
    line = firstLine(done.subject ?? done.body)
  } else if (task.status === 'dispatched') {
    lane = 'coordinator'
    line = agent ? output || 'Stopped, not reported yet' : 'Worker chat is gone, not reported yet'
  } else {
    lane = 'coordinator'
    line = 'Not dispatched yet'
  }

  return {
    key: task.id,
    runId: task.runId,
    title: task.title,
    lane,
    status: LANE_STATUS[lane],
    lastActivityAt: newest(
      task.createdAt,
      task.completedAt,
      latest?.createdAt,
      agent?.stateStartedAt
    ),
    line,
    terminalId: agent?.terminalId ?? (isTerminalHandle(handle) ? handle : null),
    chatWorker: !agent?.terminalId && isChatHandle(handle)
  }
}

/** Fallback (no CLI data): one row per agent Orca says has a dispatched task. */
export function rowFromAgent(agent: AgentInfo, output: string): WorkerRow {
  const lane: Lane =
    agent.state === 'working' ? 'running' : agent.state === 'done' ? 'done' : 'you'
  return {
    key: `agent:${agent.sessionId ?? agent.terminalId ?? agent.taskTitle}`,
    runId: null,
    title: agent.taskTitle ?? agent.title ?? '(untitled)',
    lane,
    status: LANE_STATUS[lane],
    lastActivityAt: agent.stateStartedAt,
    line: output || (agent.state === 'done' ? 'Stopped (maybe done, maybe waiting on the coordinator)' : ''),
    terminalId: agent.terminalId,
    chatWorker: !agent.terminalId && agent.sessionId !== null
  }
}

const LANE_ORDER: Record<Lane, number> = { you: 0, coordinator: 1, running: 2, failed: 3, done: 4 }

/** Who-to-act-on first, then newest activity first. */
export function sortRows(rows: readonly WorkerRow[]): WorkerRow[] {
  return [...rows].sort(
    (a, b) =>
      LANE_ORDER[a.lane] - LANE_ORDER[b.lane] || (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0)
  )
}
