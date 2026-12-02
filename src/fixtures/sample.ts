// A snapshot for tests, `orca plugin check` and screenshots: the recorded Run, with the
// worker agents Orca would list for it, plus one synthetic failed task so every lane shows.
// One worker runs in a terminal (clickable); the other is a chat worker, which Orca lists
// with a session id and no terminal id, as it does for orchestration chat workers.
import { deriveRow, parseInbox, parseRunList, parseTaskList, sortRows, type AgentInfo } from '../model'
import type { Snapshot } from '../protocol'
import { inbox, runList, taskList } from './cli-1-4-286'

export const NOW = Date.parse('2026-12-01T23:55:00Z')

export const sampleAgents: AgentInfo[] = [
  {
    terminalId: 'term-block',
    sessionId: null,
    title: 'Config loader',
    state: 'blocked',
    stateStartedAt: NOW - 4 * 60_000,
    taskTitle: 'Migrate the config loader'
  },
  {
    terminalId: null,
    sessionId: 'sess-panel',
    title: 'Status panel',
    state: 'working',
    stateStartedAt: NOW - 60_000,
    taskTitle: 'Add a status panel plugin'
  }
]

export function sampleSnapshot(): Snapshot {
  const tasks = parseTaskList(taskList)
  const messages = parseInbox(inbox)
  const byTitle = new Map(sampleAgents.map((a) => [a.taskTitle, a]))
  // Orca can read a terminal worker's output, not a chat worker's.
  const output: Record<string, string> = {
    'term-block': 'Bash(npm run migrate) needs permission: allow?'
  }
  const rows = tasks.map((t) => {
    const agent = byTitle.get(t.title)
    return deriveRow(t, messages, agent, agent?.terminalId ? output[agent.terminalId] ?? '' : '')
  })
  rows.push({
    key: 'task_failed_demo',
    runId: tasks[0].runId,
    title: 'Example: a failed task',
    lane: 'failed',
    status: 'failed',
    lastActivityAt: NOW - 30 * 60_000,
    line: 'CI failed, worker reported failed',
    terminalId: null,
    chatWorker: false
  })
  return {
    source: 'orchestration',
    note: null,
    runs: parseRunList(runList).filter((r) => !r.legacy),
    rows: sortRows(rows),
    refreshedAt: NOW
  }
}
