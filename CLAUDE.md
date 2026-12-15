# CATtleship project rules

Two people work on this repository, and every push to `main` goes live on GitHub Pages. See `README.md` for the layout.

## Pull and compare before changing anything

Before editing any file:

1. Run `git status`, then `git fetch`, and review what is new with `git log HEAD..origin/main` and `git diff HEAD...origin/main`.
2. Run `git pull --ff-only`. If it fails because of uncommitted work or diverged history, stop and tell the user. Do not stash, reset, discard or force anything without their approval.
3. Compare the latest version with the requested change. Tell the user before editing if the change is already there, conflicts with the other person's recent work, or rests on something that has since changed.

Before pushing:

1. Fetch again, and repeat the steps above if anything new has arrived.
2. Check that `git diff origin/main` contains only what was asked for.
3. Never force-push to `main`.
