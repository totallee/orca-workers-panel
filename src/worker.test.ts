// Runs src/worker.ts's activate(orca) over a mock host, with the CLI replaced by the recorded
// JSON, so no real `orca` process starts.
import { afterEach, assert, mockHost, mountWorker, test } from 'orca/testing'
import { inbox, runList, taskList } from './fixtures/cli-1-4-286'
import { NOW, sampleAgents } from './fixtures/sample'
import * as main from './worker'

const agentsAnswer = {
  agents: sampleAgents.map((a) => ({
    terminalId: a.terminalId,
    title: a.title,
    agent: 'claude',
    state: a.state,
    stateStartedAt: a.stateStartedAt,
    sessionId: a.sessionId,
    task: a.taskTitle ? { title: a.taskTitle } : null
  }))
}

const hostResults = {
  'workspace.list': {
    workspaces: [
      { id: 'ws1', kind: 'folder', name: 'home', path: '/home/user/project', branch: null, hostId: 'local' }
    ],
    truncated: false
  },
  'agents.list': agentsAnswer,
  'terminal.read': { lines: ['⏺ Running orca plugin test', '╭──╮', '│ > │'], truncated: false }
}

function recordingCli(answers: Record<string, unknown> | Error) {
  const calls: string[][] = []
  main.setCliRunner(async (args) => {
    calls.push([...args])
    if (answers instanceof Error) throw answers
    return answers[args[0]]
  })
  return calls
}

afterEach(() => main.setCliRunner(null))

test('builds one row per task from orchestration and the agent list', async () => {
  const calls = recordingCli({ 'run-list': runList, 'task-list': taskList, inbox })
  const worker = await mountWorker(main, { host: mockHost({ results: hostResults }) })
  const snap = await worker.request('workers.snapshot')
  assert.equal(snap.source, 'orchestration')
  assert.equal(snap.note, null)
  assert.deepEqual(snap.runs.map((r) => r.id), ['run_7f3a2c91d0e4'])
  const lanes = Object.fromEntries(snap.rows.map((r) => [r.key, r.lane]))
  assert.deepEqual(lanes, {
    task_d4e5f6a7b8c9: 'you',
    task_e5f6a7b8c9d0: 'running',
    task_a1b2c3d4e5f6: 'done',
    task_c3d4e5f6a7b8: 'done',
    task_b2c3d4e5f6a7: 'done'
  })
  const running = snap.rows.find((r) => r.lane === 'running')
  // A chat worker: no terminal id, so nothing to focus and no terminal output to read.
  assert.equal(running?.terminalId, null)
  assert.notEqual(running?.line, 'Running orca plugin test')
  const smoke = snap.rows.find((r) => r.key === 'task_a1b2c3d4e5f6')
  assert.equal(smoke?.terminalId, 'term_0f9e8d7c-6b5a-4c3d-9e2f-1a0b9c8d7e6f')
  assert.equal(smoke?.chatWorker, false)
  const blocked = snap.rows.find((r) => r.lane === 'you')
  assert.equal(blocked?.terminalId, 'term-block')
  assert.equal(blocked?.line, 'Running orca plugin test')
  assert.ok(snap.refreshedAt >= NOW)
  // Only the three read-only subcommands, and the legacy Run is skipped.
  assert.deepEqual(
    calls.map((c) => c[0]).sort(),
    ['inbox', 'run-list', 'task-list']
  )
  assert.ok(calls.every((c) => !c.includes('run_legacy_local')))
  assert.deepEqual(worker.refusals, [])
  await worker.deactivate()
})

test('falls back to the agent list when the CLI fails', async () => {
  recordingCli(new Error('orca run-list failed: spawn ENOENT'))
  const worker = await mountWorker(main, { host: mockHost({ results: hostResults }) })
  const snap = await worker.request('workers.snapshot')
  assert.equal(snap.source, 'agents')
  assert.match(snap.note ?? '', /ENOENT/)
  assert.deepEqual(snap.runs, [])
  assert.deepEqual(
    snap.rows.map((r) => [r.title, r.lane]),
    [
      ['Migrate the config loader', 'you'],
      ['Add a status panel plugin', 'running']
    ]
  )
  assert.ok(worker.logs.some((l) => l.includes('orchestration details unavailable')))
  await worker.deactivate()
})

test('falls back when the CLI JSON shape changed', async () => {
  recordingCli({ 'run-list': runList, 'task-list': { ok: true, result: { rows: [] } }, inbox })
  const worker = await mountWorker(main, { host: mockHost({ results: hostResults }) })
  const snap = await worker.request('workers.snapshot')
  assert.equal(snap.source, 'agents')
  assert.match(snap.note ?? '', /task-list\.tasks/)
  await worker.deactivate()
})

test('focus only focuses the terminal; nothing is typed, sent or stopped', async () => {
  recordingCli({ 'run-list': runList, 'task-list': taskList, inbox })
  const host = mockHost({ results: { ...hostResults, 'terminal.focus': { focused: true } } })
  const worker = await mountWorker(main, { host })
  assert.deepEqual(await worker.request('workers.focus', { terminalId: 'term-block' }), {
    focused: true
  })
  await worker.request('workers.snapshot')
  const methods = new Set(host.calls.map((c) => c.method))
  for (const m of methods) {
    assert.ok(
      ['workspace.list', 'agents.list', 'terminal.read', 'terminal.focus'].includes(m),
      `unexpected host call ${m}`
    )
  }
  assert.deepEqual(host.callsOf('terminal.focus'), [{ terminalId: 'term-block' }])
  await worker.deactivate()
})
