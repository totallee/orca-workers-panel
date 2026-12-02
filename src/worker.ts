// The plugin's worker: reads orchestration state through three read-only CLI commands
// (run-list, task-list, inbox; never send, reply, stop or update) and Orca's own agent list,
// and answers the panel. It never writes to a terminal or an agent.
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import type { OrcaWorkerApi } from 'orca/worker'
import {
  agentsByTask,
  isTerminalHandle,
  deriveRow,
  lastOutputLine,
  parseInbox,
  parseRunList,
  parseTaskList,
  rowFromAgent,
  sortRows,
  type AgentInfo,
  type OrchMessage,
  type OrchTask
} from './model'
import type { RunInfo, Snapshot, WorkerRow } from './protocol'

/** Runs one `orca orchestration …` command and answers its parsed JSON. */
export type CliRunner = (args: readonly string[]) => Promise<unknown>

/** The only subcommands this plugin ever runs. All three only read. */
const READ_ONLY = new Set(['run-list', 'task-list', 'inbox'])

function orcaBinary(): string {
  const dir = process.env.ORCA_CLI_BIN_DIR
  const candidates = [
    dir ? `${dir}/orca` : null,
    '/Applications/Orca.app/Contents/Resources/bin/orca',
    `${process.env.HOME ?? ''}/Applications/Orca.app/Contents/Resources/bin/orca`
  ]
  return candidates.find((c): c is string => !!c && existsSync(c)) ?? 'orca'
}

const execCli: CliRunner = (args) =>
  new Promise((resolve, reject) => {
    execFile(
      orcaBinary(),
      ['orchestration', ...args, '--json'],
      { timeout: 15_000, maxBuffer: 16 * 1024 * 1024, env: process.env },
      (error, stdout) => {
        if (error) return reject(new Error(`orca ${args[0]} failed: ${error.message}`))
        try {
          resolve(JSON.parse(stdout))
        } catch {
          reject(new Error(`orca ${args[0]}: output is not JSON`))
        }
      }
    )
  })

let runCli: CliRunner = execCli

/** Tests swap in a fake CLI; the guard still applies to it. */
export function setCliRunner(runner: CliRunner | null): void {
  runCli = runner ?? execCli
}

function cli(args: readonly string[]): Promise<unknown> {
  if (!READ_ONLY.has(args[0])) return Promise.reject(new Error(`refused: ${args[0]}`))
  return runCli(args)
}

type OrchState = { runs: RunInfo[]; tasks: OrchTask[]; messages: OrchMessage[] }

async function readOrchestration(): Promise<OrchState> {
  const runs = parseRunList(await cli(['run-list'])).filter((r) => !r.legacy)
  const tasks: OrchTask[] = []
  const messages: OrchMessage[] = []
  await Promise.all(
    runs.map(async (run) => {
      const [t, m] = await Promise.all([
        cli(['task-list', '--run', run.id, '--full']),
        cli(['inbox', '--run', run.id, '--full', '--limit', '500'])
      ])
      tasks.push(...parseTaskList(t))
      messages.push(...parseInbox(m))
    })
  )
  return { runs, tasks, messages }
}

type AgentListAnswer = {
  agents: {
    terminalId: string | null
    title: string | null
    state: AgentInfo['state']
    stateStartedAt: number
    sessionId?: string | null
    task?: { title: string } | null
  }[]
}

/** Every agent in every workspace Orca lists, plus the focused one's. */
async function readAgents(orca: OrcaWorkerApi): Promise<AgentInfo[]> {
  const answers: AgentListAnswer[] = []
  try {
    const { workspaces } = await orca.host.call('workspace.list', { includeStatus: true })
    const busy = workspaces.filter((w) => !w.status || w.status.terminalCount > 0)
    const lists = await Promise.all(
      busy.map((w) =>
        orca.host.call('agents.list', { workspaceId: w.id }).catch(() => null)
      )
    )
    for (const l of lists) if (l) answers.push(l)
  } catch {
    // Fall through to the focused workspace alone.
  }
  try {
    answers.push(await orca.host.call('agents.list'))
  } catch {
    // No focused workspace.
  }
  const seen = new Set<string>()
  const agents: AgentInfo[] = []
  for (const answer of answers) {
    for (const a of answer.agents) {
      // Chat workers have no terminal id; their session id is what identifies them.
      const id = a.sessionId ?? a.terminalId ?? `${a.title}:${a.stateStartedAt}`
      if (seen.has(id)) continue
      seen.add(id)
      agents.push({
        terminalId: a.terminalId,
        sessionId: a.sessionId ?? null,
        title: a.title,
        state: a.state,
        stateStartedAt: a.stateStartedAt,
        taskTitle: a.task?.title ?? null
      })
    }
  }
  return agents
}

/** Newest output line of the agent's terminal, only for rows still in play. */
async function readOutput(orca: OrcaWorkerApi, agent: AgentInfo | undefined): Promise<string> {
  if (!agent?.terminalId || agent.state === 'done') return ''
  try {
    const { lines } = await orca.host.call('terminal.read', {
      terminalId: agent.terminalId,
      maxLines: 80
    })
    return lastOutputLine(lines)
  } catch {
    return ''
  }
}

export async function buildSnapshot(orca: OrcaWorkerApi): Promise<Snapshot> {
  const agents = await readAgents(orca)
  const byTask = agentsByTask(agents)
  const byTerminal = new Map(
    agents.filter((a) => a.terminalId).map((a) => [a.terminalId as string, a])
  )
  let orch: OrchState | null = null
  let note: string | null = null
  try {
    orch = await readOrchestration()
  } catch (error) {
    note = error instanceof Error ? error.message : String(error)
    orca.log(`orchestration details unavailable: ${note}`)
  }

  let rows: WorkerRow[]
  if (orch) {
    const state = orch
    rows = await Promise.all(
      state.tasks.map(async (task) => {
        // Match by the worker's terminal handle when it has one; titles can be renamed.
        const agent =
          (isTerminalHandle(task.handle) ? byTerminal.get(task.handle) : undefined) ??
          byTask.get(task.title)
        const open = task.status !== 'completed' && task.status !== 'failed'
        const output = open
          ? await readOutput(
              orca,
              agent ??
                (isTerminalHandle(task.handle)
                  ? {
                      terminalId: task.handle,
                      sessionId: null,
                      title: null,
                      state: 'working',
                      stateStartedAt: 0,
                      taskTitle: null
                    }
                  : undefined)
            )
          : ''
        return deriveRow(task, state.messages, agent, output)
      })
    )
  } else {
    rows = await Promise.all(
      [...byTask.values()].map(async (agent) => rowFromAgent(agent, await readOutput(orca, agent)))
    )
  }

  return {
    source: orch ? 'orchestration' : 'agents',
    note,
    runs: orch?.runs ?? [],
    rows: sortRows(rows),
    refreshedAt: Date.now()
  }
}

export default function activate(orca: OrcaWorkerApi): void {
  // Coalesce: panels that ask while a read is in flight share it.
  let inFlight: Promise<Snapshot> | null = null
  orca.panels.handle('workers.snapshot', () => {
    inFlight ??= buildSnapshot(orca).finally(() => {
      inFlight = null
    })
    return inFlight
  })

  orca.panels.handle('workers.focus', async ({ terminalId }) => {
    const { focused } = await orca.host.call('terminal.focus', { terminalId })
    return { focused }
  })
}
