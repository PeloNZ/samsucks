---
name: push-fork
description: Pushes a branch to a configured git remote (usually the user's fork) with gh CLI credentials, switching the gh account first. Use when the user asks to push, push to the fork, or push via gh.
---

# Push a branch to a fork

Git gets GitHub credentials from `gh auth git-credential`, so the active gh account must own the remote. A wrong account gives `could not read Password for 'https://<user>@github.com'`.

## Settings

The script reads these from the repo's git config (local, not committed):

- `push-fork.remote`: the remote to push to. Required.
- `push-fork.account`: the gh account. Default: the owner in the remote URL.

## Steps

1. Push only when the user asks. A request to commit is not a request to push.
2. Run the script outside the sandbox (`dangerouslyDisableSandbox: true`). In the sandbox gh fails TLS (`x509: OSStatus -26276`) and git cannot reach the keychain.

   ```
   .claude/skills/push-fork/push-fork.sh [branch]
   ```

   The branch defaults to the current branch. The script:
   - stops with exit 3 when a setting is missing (see step 3);
   - runs `gh auth switch -h github.com -u <account>` when that account is not active;
   - fetches `<remote>/<branch>` and stops with exit 2 if the push is not a fast-forward (it never force-pushes);
   - runs `git push <remote> <branch>` (sets upstream for a new branch) and checks that `<remote>/<branch>` equals the local branch.
3. On exit 3, the script lists the remotes. Ask the user which remote to push to and, if the URL does not show it, which gh account. Then save the answers and run the script again:

   ```
   git config push-fork.remote <remote>
   git config push-fork.account <gh-user>
   ```

   Never guess a remote. Never push to a remote the user has not chosen.
4. On exit 2, show the user both commits and ask. Do not force-push.
5. If the account is not logged in, tell the user to type `! gh auth login -h github.com` and retry after.
6. Report: the branch, the old and new remote commit, and the active gh account. Do not switch the account back unless the user asks.
