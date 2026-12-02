# Workers

An Orca sidebar panel that lists the workers in your orchestration Runs. One row per task,
who it is waiting on, when it last moved, and one line of what it is doing. Press a row to
jump to that worker's terminal.

It only reads. It never sends, replies, stops or updates anything.

## Install

Push this folder to a Git repository, then on the Orca host:

```sh
orca plugin install <owner>/orca-workers-panel
```

The plugin runs its own code, so the first install stops with `approval_required` and prints
what it would be granted. Re-run the command it prints, with `--approve <fingerprint>`.

To try it from a local checkout instead:

```sh
orca plugin dev load .
```

Requires Orca 1.4.286 or later.

## What it shows

- A summary line: how many tasks are running and how many are waiting on you, then counts for
  waiting on coordinator, failed and done.
- A Run picker when there is more than one Run.
- One row per task with a lane, a status, the last activity time and one line: the report
  subject, an open question, or the newest output of the worker's terminal.
- Lanes:
  1. Waiting on you: the worker's agent is blocked or waiting (a permission prompt or a
     confirmation), or the task is blocked on a decision.
  2. Waiting on coordinator: the worker asked a question or escalated and nothing answered
     yet, or it reported but the task is not closed, or it stopped without reporting.
  3. Running: the agent is working.
  4. Failed: the task failed or its report says failed.
  5. Done: completed. These fold under a collapsible list.

The panel refreshes when it opens, when you press refresh, and on `agent.status.changed`
(debounced 3 s). It does not poll on a timer.

## Limits

- The plugin host API has no methods or events for Runs, tasks or messages. So the plugin's
  worker runs three read-only CLI commands: `orca orchestration run-list`,
  `task-list --run <id> --full` and `inbox --run <id> --full`, all with `--json`. It refuses
  any other subcommand (`READ_ONLY` in `src/worker.ts`).
- It parses the CLI JSON as Orca 1.4.286 writes it. The shapes are recorded in
  `src/fixtures/cli-1-4-286.ts`. If a newer Orca changes them, the panel says
  "orchestration details unavailable" and falls back to Orca's agent list, which cannot tell
  waiting on coordinator from done.
- `agents.list` gives an agent's task title but not its task or dispatch id. Rows match agents
  by the terminal handle the task recorded, and by title when there is none.
- Chat workers cannot be focused from a plugin, because they have no terminal. Their rows say
  to open them from the worker dock in the coordinator chat. Terminal workers are clickable.
- New tasks show up on the next refresh. A task created while no agent changes status waits
  until one does, or until you press refresh.

## Access it asks for

- `trusted-worker`: the worker runs as a Node process with your user's access, which it needs
  to run the read-only `orca orchestration` commands.
- `agent:read`: agent status changes.
- `workspace:read`: workspaces and their terminals.
- `terminal:read`: the newest lines of running workers' terminals.
- `workspace:write`: only `terminal.focus`, to jump to a worker's terminal.

## Develop

```sh
orca plugin types .                  # writes .orca/types for the type check
orca plugin test . --json            # model, worker and panel tests, no real CLI calls
orca plugin check . --json           # renders the sample, fallback and empty scenarios
npx -p typescript@5.6.3 tsc -p .     # type check
```

## License

MIT
