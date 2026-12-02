import { assert, mockHost, mount, test } from 'orca/testing'
import { sampleSnapshot } from './fixtures/sample'
import * as panel from './panel'
import type { Snapshot } from './protocol'

panel.config.debounceMs = 0

function host(snapshot: () => Snapshot, focused: { terminalId: string }[] = []) {
  let asked = 0
  const h = mockHost({
    requests: {
      'workers.snapshot': () => {
        asked++
        return snapshot()
      },
      'workers.focus': (input) => {
        focused.push(input)
        return { focused: true }
      }
    }
  })
  return { h, asked: () => asked }
}

test('shows the summary line and one row per task, coloured by lane', async () => {
  const { h } = host(sampleSnapshot)
  const view = await mount(panel, { host: h })
  assert.ok(view.find({ text: '1 running, 1 waiting on you' }))
  assert.ok(view.find({ label: 'Migrate the config loader' }))
  assert.ok(view.find({ text: 'Waiting on you' }))
  assert.ok(view.find({ text: 'Failed' }))
  assert.ok(view.find({ label: 'Done (3)' }))
  assert.equal(view.find({ label: 'orchestration details unavailable' }), null)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('pressing a row focuses that worker\'s chat', async () => {
  const focused: { terminalId: string }[] = []
  const { h } = host(sampleSnapshot, focused)
  const view = await mount(panel, { host: h })
  await view.press({ label: 'Migrate the config loader' })
  assert.deepEqual(focused, [{ terminalId: 'term-block' }])
  await view.unmount()
})

test('refreshes when an agent changes status', async () => {
  let snap = sampleSnapshot()
  const { h, asked } = host(() => snap)
  const view = await mount(panel, { host: h })
  assert.equal(asked(), 1)
  snap = {
    ...snap,
    rows: snap.rows.map((r) => (r.lane === 'you' ? { ...r, lane: 'running', status: 'running' } : r))
  }
  await view.emit('agent.status.changed', {
    workspaceId: 'ws1',
    paneKey: 'p1',
    terminalId: 'term-block',
    state: 'working',
    receivedAt: Date.now()
  })
  await view.settled()
  assert.equal(asked(), 2)
  assert.ok(view.find({ text: '2 running, 0 waiting on you' }))
  await view.unmount()
})

test('shows the fallback note when orchestration details are unavailable', async () => {
  const fallback: Snapshot = {
    ...sampleSnapshot(),
    source: 'agents',
    note: 'orca run-list failed',
    runs: []
  }
  const { h } = host(() => fallback)
  const view = await mount(panel, { host: h })
  assert.ok(view.find({ label: 'orchestration details unavailable' }))
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('chat-worker rows show where to open them and do nothing on press; terminal rows do not', async () => {
  const focused: { terminalId: string }[] = []
  const { h } = host(sampleSnapshot, focused)
  const view = await mount(panel, { host: h })
  const chatRow = view.find({ label: 'Add a status panel plugin' })
  const terminalRow = view.find({ label: 'Migrate the config loader' })
  assert.ok(chatRow && terminalRow)
  assert.ok(JSON.stringify(view.tree()).includes(panel.CHAT_HINT))
  // Active list: only the chat worker gets the hint. Block has a terminal; the synthetic
  // failed task records no worker handle at all. (Done rows sit in the collapsed list.)
  assert.equal(view.findAll({ text: panel.CHAT_HINT }).length, 1)
  await view.press({ label: 'Migrate the config loader' })
  assert.deepEqual(focused, [{ terminalId: 'term-block' }])
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('pressing a done terminal worker focuses its terminal handle', async () => {
  const focused: { terminalId: string }[] = []
  const { h } = host(sampleSnapshot, focused)
  const view = await mount(panel, { host: h })
  await view.toggle({ label: 'Done (3)' })
  await view.press({ label: 'Smoke test terminal worker' })
  assert.deepEqual(focused, [{ terminalId: 'term_0f9e8d7c-6b5a-4c3d-9e2f-1a0b9c8d7e6f' }])
  assert.deepEqual(view.errors, [])
  await view.unmount()
})
