import { assert, test } from 'orca/testing'
import { inbox, runList, taskList, FIXTURE_ORCA_VERSION } from './fixtures/cli-1-4-286'
import {
  deriveRow,
  lastOutputLine,
  parseInbox,
  parseRunList,
  parseTaskList,
  parseTime,
  rowFromAgent,
  ShapeError,
  TESTED_ORCA_VERSION,
  type AgentInfo,
  type OrchMessage,
  type OrchTask
} from './model'

const isShapeError = (e: unknown) => e instanceof ShapeError

const tasks = () => parseTaskList(taskList)
const messages = () => parseInbox(inbox)
const task = (id: string) => tasks().find((t) => t.id === id) as OrchTask

const agent = (state: AgentInfo['state'], taskTitle: string): AgentInfo => ({
  terminalId: 't1',
  sessionId: null,
  title: 'x',
  state,
  stateStartedAt: Date.parse('2026-12-01T23:59:00Z'),
  taskTitle
})

test('fixture matches the Orca version the model was written against', () => {
  assert.equal(FIXTURE_ORCA_VERSION, TESTED_ORCA_VERSION)
})

test('parses the recorded CLI JSON', () => {
  const runs = parseRunList(runList)
  assert.deepEqual(
    runs.map((r) => [r.id, r.legacy]),
    [
      ['run_7f3a2c91d0e4', false],
      ['run_legacy_local', true]
    ]
  )
  assert.equal(tasks().length, 5)
  const first = task('task_b2c3d4e5f6a7')
  assert.equal(first.status, 'completed')
  assert.equal(first.report?.outcome, 'succeeded')
  assert.equal(first.createdAt, Date.parse('2026-12-01T23:45:10Z'))
  const msgs = messages()
  assert.equal(msgs.length, 5)
  const q = msgs.find((m) => m.type === 'question') as OrchMessage
  assert.equal(q.taskId, 'task_e5f6a7b8c9d0')
  assert.equal(q.dispatchId, 'ctx_7a8b9c0d1e2f')
})

test('refuses JSON whose shape changed', () => {
  assert.throws(() => parseTaskList({ ok: false, error: { code: 'x' } }), isShapeError)
  assert.throws(() => parseTaskList({ ok: true, result: { items: [] } }), isShapeError)
  assert.throws(
    () => parseTaskList({ ok: true, result: { tasks: [{ id: 1, run_id: 'r', status: 's' }] } }),
    isShapeError
  )
  assert.throws(() => parseInbox({ ok: true, result: { messages: [{ id: 'm' }] } }), isShapeError)
  assert.throws(() => parseRunList('not json'), isShapeError)
})

test('parses both of Orca\'s time formats', () => {
  assert.equal(parseTime('2026-12-01 23:45:10'), Date.parse('2026-12-01T23:45:10Z'))
  assert.equal(parseTime('2026-12-01T23:45:22.504Z'), Date.parse('2026-12-01T23:45:22.504Z'))
  assert.equal(parseTime(null), null)
  assert.equal(parseTime('garbage'), null)
})

test('completed tasks are done, with the report subject as the line', () => {
  const row = deriveRow(task('task_b2c3d4e5f6a7'), messages(), undefined, '')
  assert.equal(row.lane, 'done')
  assert.equal(row.status, 'done')
  assert.equal(row.line, 'Flaky upload test traced to a shared temp dir')
  assert.equal(row.lastActivityAt, Date.parse('2026-12-01T23:45:22.504Z'))
})

test('a failed report is failed', () => {
  const t = { ...task('task_b2c3d4e5f6a7'), report: { outcome: 'failed', subject: 'no access', body: null } }
  assert.equal(deriveRow(t, [], undefined, '').lane, 'failed')
  assert.equal(deriveRow({ ...t, status: 'failed', report: null }, [], undefined, '').status, 'failed')
})

test('an answered question no longer waits on the coordinator', () => {
  const t = task('task_e5f6a7b8c9d0')
  const row = deriveRow(t, messages(), agent('working', t.title), 'writing tests')
  assert.equal(row.lane, 'running')
  assert.equal(row.line, 'writing tests')
  assert.equal(row.terminalId, 't1')
})

test('an open question waits on the coordinator', () => {
  const t = task('task_e5f6a7b8c9d0')
  const unanswered = messages().filter((m) => m.type !== 'status')
  const row = deriveRow(t, unanswered, agent('done', t.title), '')
  assert.equal(row.lane, 'coordinator')
  assert.equal(row.status, 'waiting')
  assert.match(row.line, /^The plugin host API has no methods/)
})

test('a blocked agent waits on you, even with an open question', () => {
  const t = task('task_e5f6a7b8c9d0')
  const unanswered = messages().filter((m) => m.type !== 'status')
  const row = deriveRow(t, unanswered, agent('blocked', t.title), 'Allow Bash?')
  assert.equal(row.lane, 'you')
  assert.equal(row.line, 'Allow Bash?')
})

test('a dispatched task with no chat and no report waits on the coordinator', () => {
  const row = deriveRow(task('task_d4e5f6a7b8c9'), messages(), undefined, '')
  assert.equal(row.lane, 'coordinator')
  assert.equal(row.terminalId, null)
  assert.match(row.line, /Worker chat is gone/)
})

test('picks the newest real output line from an agent terminal', () => {
  assert.equal(
    lastOutputLine(['⏺ Reading files', 'some tool output', '╭────╮', '│ >   │', '╰────╯', '  ? for shortcuts']),
    'Reading files'
  )
  assert.equal(lastOutputLine(['$ ls', 'model.ts  worker.ts', '────', '']), 'model.ts  worker.ts')
  assert.equal(lastOutputLine([]), '')
})

test('a chat worker in the fallback view is keyed by its session id, with nothing to focus', () => {
  const chat: AgentInfo = { ...agent('working', 'Some task'), terminalId: null, sessionId: 's-1' }
  const row = rowFromAgent(chat, '')
  assert.equal(row.key, 'agent:s-1')
  assert.equal(row.terminalId, null)
  assert.equal(row.lane, 'running')
})

test('a finished terminal worker row focuses its term_ handle from the report', () => {
  const t = task('task_a1b2c3d4e5f6')
  assert.equal(t.handle, 'term_0f9e8d7c-6b5a-4c3d-9e2f-1a0b9c8d7e6f')
  const row = deriveRow(t, messages(), undefined, '')
  assert.equal(row.lane, 'done')
  assert.equal(row.terminalId, 'term_0f9e8d7c-6b5a-4c3d-9e2f-1a0b9c8d7e6f')
  assert.equal(row.chatWorker, false)
})

test('a chat worker row has no terminal and is flagged as a chat worker', () => {
  const t = task('task_b2c3d4e5f6a7')
  assert.match(t.handle ?? '', /^structworker_/)
  const row = deriveRow(t, messages(), undefined, '')
  assert.equal(row.terminalId, null)
  assert.equal(row.chatWorker, true)
})

test('an in-flight task takes its handle from the dispatch assignee', () => {
  const t = task('task_d4e5f6a7b8c9')
  assert.equal(t.handle, 'structworker_4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f7a')
  const onTerminal = { ...t, handle: 'term_x' }
  assert.equal(deriveRow(onTerminal, [], undefined, '').terminalId, 'term_x')
})
