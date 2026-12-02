// Workers: one row per orchestration task, coloured by who it waits on. Read-only: the only
// action is pressing a row, which focuses that worker's chat. Refreshes on agent status
// changes (debounced) and once when the panel opens; never on a timer.
import {
  atom,
  Badge,
  Callout,
  Collapsible,
  derived,
  EmptyState,
  Heading,
  IconButton,
  List,
  ListItem,
  on,
  plugin,
  read,
  RelativeTime,
  Row,
  Select,
  set,
  Skeleton,
  Stack,
  Text,
  type PanelContext,
  type Tone
} from 'orca'
import type { Lane, Snapshot, WorkerRow } from './protocol'

/**
 * Orca's plugin API cannot focus a chat worker (it has no terminal id), so those rows say
 * where to open them instead. Terminal workers stay clickable.
 */
export const CHAT_HINT = 'Open from the worker dock in the coordinator chat'

/** Tests set this to 0 to refresh at once. */
export const config = { debounceMs: 3000 }

const LANES: Record<Lane, { label: string; tone: Tone }> = {
  you: { label: 'Waiting on you', tone: 'warning' },
  coordinator: { label: 'Waiting on coordinator', tone: 'neutral' },
  running: { label: 'Running', tone: 'accent' },
  failed: { label: 'Failed', tone: 'danger' },
  done: { label: 'Done', tone: 'success' }
}

const ALL = 'all'

const snapshot = atom<Snapshot | null>(null)
const error = atom<string | null>(null)
const focusNote = atom<string | null>(null)
/** Which Run to show; kept across panel runs. */
const runFilter = atom('runFilter', ALL, { persist: 'plugin' })

const visibleRows = derived(() => {
  const snap = read(snapshot)
  if (!snap) return []
  const run = read(runFilter)
  if (run === ALL || snap.source !== 'orchestration') return snap.rows
  return snap.rows.filter((r) => r.runId === run)
})

let refreshing: Promise<void> | null = null
let again = false

async function refresh(): Promise<void> {
  if (refreshing) {
    again = true
    return refreshing
  }
  refreshing = (async () => {
    do {
      again = false
      try {
        set(snapshot, await plugin.request('workers.snapshot', undefined, { timeoutMs: 60_000 }))
        set(error, null)
      } catch (e) {
        set(error, e instanceof Error ? e.message : String(e))
      }
    } while (again)
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

async function focus(row: WorkerRow): Promise<void> {
  if (!row.terminalId) return
  try {
    const { focused } = await plugin.request('workers.focus', { terminalId: row.terminalId })
    set(focusNote, focused ? null : `Couldn't switch to ${row.title}`)
  } catch (e) {
    set(focusNote, `Couldn't switch to ${row.title}: ${e instanceof Error ? e.message : String(e)}`)
  }
}

export function setup(ctx: PanelContext): void {
  let timer: ReturnType<typeof setTimeout> | null = null
  const schedule = () => {
    if (config.debounceMs <= 0) return void refresh()
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      void refresh()
    }, config.debounceMs)
  }
  ctx.subscriptions.push(on('agent.status.changed', schedule))
  ctx.signal.addEventListener('abort', () => {
    if (timer) clearTimeout(timer)
  })
  void refresh()
}

function WorkerItem({ row }: { row: WorkerRow }) {
  const lane = LANES[row.lane]
  return (
    <ListItem
      title={row.title}
      description={row.line || undefined}
      disabled={!row.terminalId}
      onPress={row.terminalId ? () => focus(row) : undefined}
    >
      <Stack gap="xs">
        <Row gap="xs" align="center">
          <Badge tone={lane.tone}>{lane.label}</Badge>
          <Text size="xs" muted>
            {row.status}
          </Text>
          {row.lastActivityAt !== null ? (
            <RelativeTime at={row.lastActivityAt} format="short" muted />
          ) : null}
        </Row>
        {row.chatWorker && !row.terminalId ? (
          <Text size="xs" muted>
            {CHAT_HINT}
          </Text>
        ) : null}
      </Stack>
    </ListItem>
  )
}

export default function Panel() {
  const snap = read(snapshot)
  const err = read(error)
  const rows = read(visibleRows)
  const run = read(runFilter)

  if (!snap) {
    return err ? (
      <Callout tone="danger" title="Can't read worker status">
        <Text size="sm">{err}</Text>
      </Callout>
    ) : (
      <Skeleton lines={4} label="Loading worker status" />
    )
  }

  const active = rows.filter((r) => r.lane !== 'done')
  const done = rows.filter((r) => r.lane === 'done')
  const count = (lane: Lane) => rows.filter((r) => r.lane === lane).length
  const runOptions = [
    { value: ALL, label: 'All runs' },
    ...snap.runs.map((r) => ({ value: r.id, label: r.objective || r.id }))
  ]

  return (
    <Stack gap="sm">
      <Row justify="between" align="center">
        <Heading level={2}>Workers</Heading>
        <IconButton icon="refresh" label="Refresh" size="sm" variant="ghost" onPress={refresh} />
      </Row>
      <Text weight="semibold">
        {count('running')} running, {count('you')} waiting on you
      </Text>
      <Text size="xs" muted>
        {count('coordinator')} waiting on coordinator · {count('failed')} failed · {count('done')} done
      </Text>
      {snap.source === 'orchestration' && snap.runs.length > 1 ? (
        <Select
          label="Run"
          labelHidden
          value={run}
          options={runOptions}
          onChange={(value) => set(runFilter, value)}
        />
      ) : null}
      {snap.source === 'agents' ? (
        <Callout tone="warning" icon="info" title="orchestration details unavailable">
          <Text size="xs">Showing Orca's agent status only, can't tell waiting-on-coordinator from done. {snap.note ?? ''}</Text>
        </Callout>
      ) : null}
      {err ? (
        <Text size="xs" tone="danger">
          Refresh failed, showing the last result: {err}
        </Text>
      ) : null}
      {read(focusNote) ? (
        <Text size="xs" tone="warning">
          {read(focusNote)}
        </Text>
      ) : null}
      {active.length === 0 ? (
        <EmptyState icon="check" title="No active tasks" />
      ) : (
        <List label="Active tasks">
          {active.map((row) => (
            <WorkerItem row={row} />
          ))}
        </List>
      )}
      {done.length > 0 ? (
        <Collapsible title={`Done (${done.length})`}>
          <List label="Done tasks">
            {done.map((row) => (
              <WorkerItem row={row} />
            ))}
          </List>
        </Collapsible>
      ) : null}
      <Text size="xs" muted>
        Updated <RelativeTime at={snap.refreshedAt} format="short" muted />
      </Text>
    </Stack>
  )
}
