# kcard

A small command-line client for [Kaneo](https://kaneo.app). It keeps a card in
sync with real work: one command to create it, one to move it, one to write a
note, one to link the pull request.

It also works inside Claude Code. Two hooks put the active card into the session
and remind the agent to update the board before it finishes.

Tested with Kaneo 2.50.0. No npm packages. One file.

## Why

The board is only useful when it matches the work. The web UI adds
clicking to every step, so the board drifts. `kcard` makes each step one short
command, and gives coding agents a single, safe way to update the board.

## Requirements

- Node.js 18 or newer
- A running Kaneo instance and an account on it

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/SammyJai-Lab/kcard/main/kcard \
  -o ~/.local/bin/kcard
chmod +x ~/.local/bin/kcard
```

Make sure `~/.local/bin` is on your `PATH`.

The command above installs the latest code on `main`. To pin a version, replace
`main` in the URL with a release tag. The tags are listed at
https://github.com/SammyJai-Lab/kcard/tags. Check the installed version with
`kcard version`.

## Configure

Create `~/.config/kcard/config.json` and set mode 600:

```json
{
  "api": "http://127.0.0.1:8480/api",
  "email": "you@example.com",
  "password": "your-password"
}
```

`kcard` signs in once and caches the session token in
`~/.config/kcard/session`.

Environment variables override the file:

| Variable | Meaning |
| --- | --- |
| `KCARD_API` | API base URL. Default `http://127.0.0.1:8480/api`. |
| `KCARD_ORIGIN` | Origin sent with requests. Default: origin of `KCARD_API`. |
| `KCARD_TOKEN` | Session token. Skips sign-in. |
| `KCARD_EMAIL`, `KCARD_PASSWORD` | Credentials for sign-in. |
| `KCARD_WORKSPACE` | Workspace id or slug. Default: the first workspace. |
| `KCARD_PROJECT` | Default project name or slug. |
| `KCARD_HOME` | State directory. Default `~/.config/kcard`. |

Kaneo checks the `Origin` header on sign-in and on API calls. `kcard` sends the
origin of `KCARD_API`. If your browser URL and your API URL use different
origins, set `KCARD_ORIGIN` to a trusted origin (for example the public URL).

## Commands

```sh
kcard new "Title" -p miniset -d "why this change exists"
kcard start                # move the current card to in-progress
kcard note "decision or evidence"
kcard review               # when the pull request opens
kcard pr MIN-12 https://github.com/owner/repo/pull/7
kcard done                 # after the merge
```

| Command | What it does |
| --- | --- |
| `kcard new "T" [-p P] [-d D] [-s S]` | Create a card and make it current. |
| `kcard start`, `review`, `done` | Move the current card. |
| `kcard status PROJ-12 in-review` | Move any card to any column slug. |
| `kcard note [PROJ-12] "text"` | Add a comment. |
| `kcard pr PROJ-12 <url>` | Attach a pull request link. |
| `kcard use PROJ-12` | Set the current card. |
| `kcard current`, `show PROJ-12` | Read the board. |
| `kcard list [-p P] [--all]` | Show the columns and the cards. |
| `kcard projects` | List the projects in the workspace. |

A ticket id is the project slug plus the task number, for example `MIN-12`.

The current card for a checkout is stored in `.kaneo/current` at the repository
root. Add `.kaneo/` to `.gitignore`.

The default project is the project that has the name of the current git
repository. Use `-p` or `KCARD_PROJECT` when the names differ.

## Claude Code hooks

Copy [`examples/claude-code/settings.json`](examples/claude-code/settings.json)
to `.claude/settings.json` in your repository, and adjust the path.

- `SessionStart` prints the active card into the session.
- `Stop` blocks the end of a session that changed files but did not touch a
  card. It fires once per session and prints the exact command to run. It
  compares a snapshot of `git status` taken at session start, so changes that
  already existed before the session do not trigger it.

The hooks stay silent when the board is down. They never block work because of
a server problem.

## Notes

- This project is not affiliated with Kaneo. Kaneo is a separate open-source
  project: [github.com/usekaneo/kaneo](https://github.com/usekaneo/kaneo).
- The script uses the Kaneo HTTP API. A Kaneo release can change that API.
- License: MIT.
