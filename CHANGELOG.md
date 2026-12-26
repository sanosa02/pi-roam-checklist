# Changelog

## [0.1.0]

### Added

- The `checklist.plan` kind: a session's todo list of steps (`pending`, `active`, `done`) and a revision.
- The agent tool `checklist__plan__update`: sets the session's whole checklist; the second call updates the same one.
- The inline card in the conversation: the newest update's checklist, live, with the active step spinning and done
  steps checked; older updates stay a line on the run.
- The checklist's own view.
