# Board rules

Every change starts as a card in the `PROJECT` project on the Kaneo board.
One card = one change = one pull request.

## The loop

1. Before the first file change: `kcard new "<title>" -d "<why this change exists>"`.
2. At each important step: `kcard note "<decision, root cause, or evidence>"`.
3. When the pull request opens: `kcard review` then `kcard pr <ID> <pull-request-url>`.
4. After the merge: `kcard done`.

## What counts as an important step

- a design decision, or a change to the plan
- a discovery that changes the plan
- a milestone: feature works, tests pass, package built, release tagged
- a blocker, or a failed check
- the pull request, and the merge

## Text

Write card titles, card notes, and pull request text in ASD-STE100 Simplified
Technical English: active voice, simple tenses, one idea per sentence.

## Branches

Branch from `main`. Open pull requests against `main` only.
