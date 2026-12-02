// CLI JSON in the shape `orca orchestration <cmd> --json` answers on Orca 1.4.286. The field
// names and types are recorded from a real Run; the ids and text are sample data.
// Includes one terminal worker (task_a1b2c3d4e5f6, handle term_…); the rest are chat workers.
// The tests parse these with src/model.ts. If a newer Orca changes the shapes, re-record them
// (run-list; task-list --run <id> --full; inbox --run <id> --full) and run `orca plugin test .`.
export const FIXTURE_ORCA_VERSION = '1.4.286'

export const runList: unknown = {
  "ok": true,
  "result": {
    "runs": [
      {
        "id": "run_7f3a2c91d0e4",
        "objective": "Ship the next minor release"
      },
      {
        "id": "run_legacy_local",
        "objective": "Legacy orchestration state (inspect only)",
        "legacy": true
      }
    ]
  }
}

export const taskList: unknown = {
  "id": "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  "ok": true,
  "result": {
    "runId": "run_7f3a2c91d0e4",
    "legacyReadOnly": false,
    "tasks": [
      {
        "id": "task_a1b2c3d4e5f6",
        "run_id": "run_7f3a2c91d0e4",
        "parent_id": null,
        "created_by_terminal_handle": null,
        "created_by_pane_key": null,
        "created_by_process_incarnation": null,
        "created_by_run_generation": null,
        "task_title": "Smoke test terminal worker",
        "display_name": "Smoke test terminal worker",
        "spec": "Smoke test of the dispatch path. Do nothing else: report worker_done with the single word ok.\n",
        "status": "completed",
        "deps": "[]",
        "result": "{\"provenance\":\"worker_report\",\"outcome\":\"succeeded\",\"messageId\":\"msg_1a2b3c4d5e6f\",\"reportedBy\":\"term_0f9e8d7c-6b5a-4c3d-9e2f-1a0b9c8d7e6f\",\"subject\":\"ok\",\"body\":\"ok\",\"completedBy\":\"term_0f9e8d7c-6b5a-4c3d-9e2f-1a0b9c8d7e6f\",\"filesModified\":[],\"reportPath\":null,\"completedAt\":\"2026-12-02T00:20:03.439Z\"}",
        "created_at": "2026-12-02 00:19:52",
        "completed_at": "2026-12-02T00:20:03.440Z"
      },
      {
        "id": "task_b2c3d4e5f6a7",
        "run_id": "run_7f3a2c91d0e4",
        "parent_id": null,
        "created_by_terminal_handle": null,
        "created_by_pane_key": null,
        "created_by_process_incarnation": null,
        "created_by_run_generation": 1,
        "task_title": "Triage the flaky upload test",
        "display_name": "Triage the flaky upload test",
        "spec": "Find out why the upload integration test fails about one run in ten. Read only: no fixes yet. Report the cause with evidence.\n",
        "status": "completed",
        "deps": "[]",
        "result": "{\"provenance\":\"worker_report\",\"outcome\":\"succeeded\",\"messageId\":\"msg_2b3c4d5e6f7a\",\"reportedBy\":\"structworker_3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f\",\"subject\":\"Flaky upload test traced to a shared temp dir\",\"body\":\"Two test files write to the same temp dir and race when run in parallel. A per-test temp dir fixes it in a local run of 200 iterations. No code changed.\",\"completedBy\":\"structworker_3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f\",\"filesModified\":[],\"reportPath\":null,\"completedAt\":\"2026-12-01T23:45:22.503Z\"}",
        "created_at": "2026-12-01 23:45:10",
        "completed_at": "2026-12-01T23:45:22.504Z"
      },
      {
        "id": "task_c3d4e5f6a7b8",
        "run_id": "run_7f3a2c91d0e4",
        "parent_id": null,
        "created_by_terminal_handle": null,
        "created_by_pane_key": null,
        "created_by_process_incarnation": null,
        "created_by_run_generation": 1,
        "task_title": "Draft the release notes",
        "display_name": "Draft the release notes",
        "spec": "Draft release notes for the next minor version from the merged pull requests. Draft only, publish nothing.\n",
        "status": "completed",
        "deps": "[]",
        "result": "{\"provenance\":\"worker_report\",\"outcome\":\"succeeded\",\"messageId\":\"msg_3c4d5e6f7a8b\",\"reportedBy\":\"structworker_3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f\",\"subject\":\"Release notes drafted, nothing published\",\"body\":\"Drafted notes from 14 merged pull requests, grouped into features, fixes and docs. Nothing was published. Left: a maintainer reviews the draft.\",\"completedBy\":\"structworker_3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f\",\"filesModified\":[],\"reportPath\":null,\"completedAt\":\"2026-12-01T23:48:11.770Z\"}",
        "created_at": "2026-12-01 23:46:07",
        "completed_at": "2026-12-01T23:48:11.771Z"
      },
      {
        "id": "task_d4e5f6a7b8c9",
        "run_id": "run_7f3a2c91d0e4",
        "parent_id": null,
        "created_by_terminal_handle": null,
        "created_by_pane_key": null,
        "created_by_process_incarnation": null,
        "created_by_run_generation": 1,
        "task_title": "Migrate the config loader",
        "display_name": "Migrate the config loader",
        "spec": "Move the config loader from the legacy INI parser to the TOML one. Keep the public API unchanged and run the full test suite.\n",
        "status": "dispatched",
        "deps": "[]",
        "result": null,
        "created_at": "2026-12-01 23:48:42",
        "completed_at": null,
        "assignee_handle": "structworker_4d5e6f7a-8b9c-4d0e-9f1a-2b3c4d5e6f7a",
        "dispatch_id": "ctx_6f7a8b9c0d1e"
      },
      {
        "id": "task_e5f6a7b8c9d0",
        "run_id": "run_7f3a2c91d0e4",
        "parent_id": null,
        "created_by_terminal_handle": null,
        "created_by_pane_key": null,
        "created_by_process_incarnation": null,
        "created_by_run_generation": 1,
        "task_title": "Add a status panel plugin",
        "display_name": "Add a status panel plugin",
        "spec": "Build a sidebar panel that lists orchestration workers and who each one waits on. Report with worker_done.\n",
        "status": "dispatched",
        "deps": "[]",
        "result": null,
        "created_at": "2026-12-01 23:50:40",
        "completed_at": null,
        "assignee_handle": "structworker_5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b",
        "dispatch_id": "ctx_7a8b9c0d1e2f"
      }
    ],
    "count": 4
  },
  "_meta": {
    "runtimeId": "1b2c3d4e-5f6a-4b7c-9d8e-0f1a2b3c4d5e"
  }
}

export const inbox: unknown = {
  "id": "2c3d4e5f-6a7b-4c8d-8e9f-1a2b3c4d5e6f",
  "ok": true,
  "result": {
    "messages": [
      {
        "id": "msg_1a2b3c4d5e6f",
        "run_id": "run_7f3a2c91d0e4",
        "delivery_contract": "current_delivery",
        "from_handle": "term_0f9e8d7c-6b5a-4c3d-9e2f-1a0b9c8d7e6f",
        "to_handle": "run:run_7f3a2c91d0e4",
        "subject": "ok",
        "body": "ok",
        "type": "worker_done",
        "priority": "normal",
        "thread_id": null,
        "payload": "{\"taskId\":\"task_a1b2c3d4e5f6\",\"dispatchId\":\"ctx_8b9c0d1e2f3a\",\"outcome\":\"succeeded\"}",
        "read": 1,
        "sequence": 26,
        "created_at": "2026-12-02T00:20:03Z",
        "delivered_at": "2026-12-02T00:20:03Z",
        "sender_pane_key": "5f6a7b8c-9d0e-4f1a-8b2c-3d4e5f6a7b8c:6a7b8c9d-0e1f-4a2b-9c3d-4e5f6a7b8c9d",
        "pointer_enter_pending": 0,
        "pointer_pty_id": null,
        "pointer_process_incarnation": null,
        "whole_offer_operation_id": "1796168700000-0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a"
      },
      {
        "id": "msg_5e6f7a8b9c0d",
        "run_id": "run_7f3a2c91d0e4",
        "delivery_contract": "current_delivery",
        "from_handle": "run:run_7f3a2c91d0e4",
        "to_handle": "dispatch:ctx_7a8b9c0d1e2f",
        "subject": "Re: Question",
        "body": "Yes. Keep it read-only: run-list, task-list and inbox, never send or stop. Refresh on agent.status.changed with a short debounce, and fall back to the agent list if the CLI JSON does not parse.",
        "type": "status",
        "priority": "normal",
        "thread_id": "msg_4d5e6f7a8b9c",
        "payload": null,
        "read": 1,
        "sequence": 4,
        "created_at": "2026-12-01T23:51:20Z",
        "delivered_at": "2026-12-01T23:51:20Z",
        "sender_pane_key": null,
        "pointer_enter_pending": 0,
        "pointer_pty_id": null,
        "pointer_process_incarnation": null,
        "whole_offer_operation_id": "1796168800000-1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b"
      },
      {
        "id": "msg_4d5e6f7a8b9c",
        "run_id": "run_7f3a2c91d0e4",
        "delivery_contract": "current_delivery",
        "from_handle": "dispatch:ctx_7a8b9c0d1e2f",
        "to_handle": "run:run_7f3a2c91d0e4",
        "subject": "Question",
        "body": "The plugin host API has no methods for runs, tasks or messages. Should the panel read them from the read-only orchestration CLI instead?",
        "type": "question",
        "priority": "normal",
        "thread_id": "msg_4d5e6f7a8b9c",
        "payload": "{\"taskId\": \"task_e5f6a7b8c9d0\", \"dispatchId\": \"ctx_7a8b9c0d1e2f\", \"question\": \"The plugin host API has no methods for runs, tasks or messages. Should the panel read them from the read-only orchestration CLI instead?\", \"options\": []}",
        "read": 1,
        "sequence": 3,
        "created_at": "2026-12-01T23:51:11Z",
        "delivered_at": "2026-12-01T23:51:11Z",
        "sender_pane_key": null,
        "pointer_enter_pending": 0,
        "pointer_pty_id": null,
        "pointer_process_incarnation": null,
        "whole_offer_operation_id": "1796168900000-2c2c2c2c2c2c2c2c2c2c2c2c2c2c2c2c"
      },
      {
        "id": "msg_3c4d5e6f7a8b",
        "run_id": "run_7f3a2c91d0e4",
        "delivery_contract": "current_delivery",
        "from_handle": "structworker_3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
        "to_handle": "run:run_7f3a2c91d0e4",
        "subject": "Release notes drafted, nothing published",
        "body": "Drafted notes from 14 merged pull requests, grouped into features, fixes and docs. Nothing was published. Left: a maintainer reviews the draft.",
        "type": "worker_done",
        "priority": "normal",
        "thread_id": null,
        "payload": "{\"taskId\":\"task_c3d4e5f6a7b8\",\"dispatchId\":\"ctx_0d1e2f3a4b5c\",\"outcome\":\"succeeded\"}",
        "read": 1,
        "sequence": 2,
        "created_at": "2026-12-01T23:48:11Z",
        "delivered_at": "2026-12-01T23:48:11Z",
        "sender_pane_key": "5f6a7b8c-9d0e-4f1a-8b2c-3d4e5f6a7b8c:6a7b8c9d-0e1f-4a2b-9c3d-4e5f6a7b8c9d",
        "pointer_enter_pending": 0,
        "pointer_pty_id": null,
        "pointer_process_incarnation": null,
        "whole_offer_operation_id": "1796169000000-3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d"
      },
      {
        "id": "msg_2b3c4d5e6f7a",
        "run_id": "run_7f3a2c91d0e4",
        "delivery_contract": "current_delivery",
        "from_handle": "structworker_3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
        "to_handle": "run:run_7f3a2c91d0e4",
        "subject": "Flaky upload test traced to a shared temp dir",
        "body": "Two test files write to the same temp dir and race when run in parallel. A per-test temp dir fixes it in a local run of 200 iterations. No code changed.",
        "type": "worker_done",
        "priority": "normal",
        "thread_id": null,
        "payload": "{\"taskId\":\"task_b2c3d4e5f6a7\",\"dispatchId\":\"ctx_9c0d1e2f3a4b\",\"outcome\":\"succeeded\"}",
        "read": 1,
        "sequence": 1,
        "created_at": "2026-12-01T23:45:22Z",
        "delivered_at": "2026-12-01T23:45:22Z",
        "sender_pane_key": "5f6a7b8c-9d0e-4f1a-8b2c-3d4e5f6a7b8c:6a7b8c9d-0e1f-4a2b-9c3d-4e5f6a7b8c9d",
        "pointer_enter_pending": 0,
        "pointer_pty_id": null,
        "pointer_process_incarnation": null,
        "whole_offer_operation_id": "1796169100000-4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e4e"
      }
    ],
    "count": 4
  },
  "_meta": {
    "runtimeId": "1b2c3d4e-5f6a-4b7c-9d8e-0f1a2b3c4d5e"
  }
}
