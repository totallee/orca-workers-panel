// `orca plugin check` and `orca plugin shot --scenario` render the panel once per scenario.
import { defineCheck } from 'orca/testing'
import { sampleSnapshot } from './fixtures/sample'

const snap = sampleSnapshot()

export default defineCheck({
  sample: { requests: { 'workers.snapshot': () => snap, 'workers.focus': () => ({ focused: true }) } },
  fallback: {
    requests: {
      'workers.snapshot': () => ({ ...snap, source: 'agents', note: 'orca run-list failed', runs: [] })
    }
  },
  empty: { requests: { 'workers.snapshot': () => ({ ...snap, rows: [] }) } }
})
