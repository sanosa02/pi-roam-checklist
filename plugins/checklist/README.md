# Checklist

A [Pi Roam](https://pi.dev) plugin: a short todo list the agent keeps current while it works, drawn **inline in the
conversation** — the step under way spinning, finished steps checked, what is left still to do.

```
Checklist                                    2 of 4 done
◌  Read the code
◉  Change it
○  Test it
○  Open the pull request
```

**It gets used without asking.** \`checklist__plan__update\` is offered to the model as a normal tool whose
description requires a list for work of three or more steps. If a request runs past three tool calls without one, the
next call is held back once with that instruction.

**It stays in view.** While steps are left, a line under the message box shows the step under way and how many are
done; press it for the whole list.

The agent sets the list with its `checklist__plan__update` tool when it starts work of several steps, and calls it
again as each step starts or finishes. The newest call's card is the full list, live; an older update folds to its line
on the run and draws no second copy.

## Install

On your Pi's **Plugins** page choose **Add plugin**, or run:

```sh
pi-roam plugin install git:github.com/utsengar/pi-roam-checklist
```

Needs Pi Roam 1.10 or newer, with the built-in transcript plugin (`pi.transcript`, on by default).

## How it works

- **Whole-list updates** use `checklist__plan__update({ steps: [{ text, status, activeForm? }] })`, where `status` is
  `pending`, `active` (the step being worked on now) or `done`. Every call replaces the whole list, so it always says
  where every step stands. Omit a step to remove it.
- **Active wording** follows Claude Code's `activeForm`: an optional present-tense label such as `Reading the code`
  appears only while the step is active; pending and done steps show `text`.
- **Readback** uses `checklist__plan__list()` to return the current steps, revision, and progress. Before the first
  update it returns an empty list at revision 0.
- **The checklist lives in the session** as a thing of kind `checklist.plan` (steps and a revision), so it survives a
  reload and opens as its own read-only view. Each update bumps its revision.
- **The inline card** draws the checklist as it is now, for the call that set the latest revision. While the plan is
  gone (or not readable) it falls back to the steps the call itself kept.
- **The active step** ticks with Pi's working mark (`WorkingMark`), the same sign the transcript uses for an agent at
  work.

## Claude Code parity

Inspired by [Claude Code's task-tracking tools](https://code.claude.com/docs/en/agent-sdk/todo-tracking), the plugin
mirrors the core task-list experience rather than the full task-management API:

| Claude Code | Checklist |
| --- | --- |
| `pending`, `in_progress`, `completed`, `deleted` | `pending`, `active`, `done`; omit a step to delete it |
| `subject` and `activeForm` | `text` and optional `activeForm` |
| `TaskList` readback | `checklist__plan__list` |
| `TaskCreate` and `TaskUpdate` | `checklist__plan__update` creates and replaces the session list |
| Tasks persist across resume and compaction | The session thing persists across reloads and can be read back |
| Live progress display | The newest inline card renders the latest revision live |

Stable per-task IDs and patching, descriptions, dependencies, owners, metadata, and named cross-session lists are
intentionally out of scope. The checklist is a short, session-local progress display.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
```

The plugin lives in `plugins/checklist/`; the repository root holds the dev tooling and scripts.

## License

[MIT](LICENSE)
