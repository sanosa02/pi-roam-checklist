# Changelog

## [Unreleased]

- A step the agent won't do is marked `skipped` and shown struck through, counted apart. An update that leaves out any
  step is refused until the next request.
- Subagents can no longer write the session's list.
- A list is required for work of several steps: \`update\` is a normal tool, and a request past three tool calls
  without a list has its next call held back once.
- Removed: the line under the message box. The list is drawn in the conversation only.
- Fixed: every update failed with `no migrate from version 1 to 2` on a Pi that had used 0.1.0.
### Added

- Optional `activeForm` wording for the step under way, matching Claude Code's task-list behavior.
- The `checklist__plan__list` tool for reading the current checklist after a reload or when resuming work.
- A Claude Code parity matrix that distinguishes the core checklist experience from intentionally omitted task-management features.

## [0.1.0]

### Added

- The `checklist.plan` kind: a session's todo list of steps (`pending`, `active`, `done`) and a revision.
- The agent tool `checklist__plan__update`: sets the session's whole checklist; the second call updates the same one.
- The inline card in the conversation: the newest update's checklist, live, with the active step spinning and done
  steps checked; older updates stay a line on the run.
- The checklist's own view.
