# Checklist

A [Pi Roam](https://pi.dev) plugin: a short todo list the agent keeps current while it works, drawn **inline in the
conversation** — the step under way spinning, finished steps checked, what is left still to do.

Inspired by [Claude Code's task-tracking tools](https://code.claude.com/docs/en/agent-sdk/todo-tracking), which keep a
live todo list as Claude works.

![The Checklist card with a completed step, an active step, and a pending step](docs/checklist-demo.png)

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

- **One tool for the agent**, `checklist__plan__update({ steps: [{ text, status }] })`, where `status` is `pending`,
  `active` (the step being worked on now) or `done`. Every call replaces the whole list, so it always says where every
  step stands.
- **The checklist lives in the session** as a thing of kind `checklist.plan` (steps and a revision), so it survives a
  reload and opens as its own read-only view. Each update bumps its revision.
- **The inline card** draws the checklist as it is now, for the call that set the latest revision. While the plan is
  gone (or not readable) it falls back to the steps the call itself kept.
- **The active step** ticks with Pi's working mark (`WorkingMark`), the same sign the transcript uses for an agent at
  work.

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
