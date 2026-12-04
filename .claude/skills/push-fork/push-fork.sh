#!/usr/bin/env bash
# Push a branch to a configured remote with gh credentials.
#   push-fork.sh [branch]        (default: the current branch)
# Settings come from git config of the current repo:
#   push-fork.remote    remote to push to (required)
#   push-fork.account   gh account that owns the credentials (default: owner in the remote URL)
# Exit 3 when push-fork.remote is not set. Exit 2 when the push is not a fast-forward.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

remote=$(git config --get push-fork.remote || true)
if [ -z "$remote" ]; then
  echo "push-fork.remote is not set. Remotes:" >&2
  git remote -v >&2
  echo "Set it with: git config push-fork.remote <remote>" >&2
  exit 3
fi
url=$(git remote get-url "$remote" 2>/dev/null) || {
  echo "No remote $remote." >&2
  exit 1
}

account=$(git config --get push-fork.account || true)
if [ -z "$account" ]; then
  # https://[user@]github.com/<owner>/<repo>[.git] or git@github.com:<owner>/<repo>[.git]
  account=$(printf '%s\n' "$url" | sed -E 's#^(https://([^@/]*@)?|git@)github\.com[:/]([^/]+)/.*#\3#')
  case "$account" in
    "$url" | "")
      echo "Cannot read the account from $url. Set it with: git config push-fork.account <gh-user>" >&2
      exit 3
      ;;
  esac
fi

branch=${1:-$(git symbolic-ref --short -q HEAD || true)}
[ -n "$branch" ] || {
  echo "No branch given and HEAD is detached." >&2
  exit 1
}
git rev-parse --verify -q "refs/heads/$branch" >/dev/null || {
  echo "No local branch $branch." >&2
  exit 1
}

if ! gh auth status -h github.com --active 2>/dev/null | grep -q "account $account"; then
  gh auth switch -h github.com -u "$account"
fi

old=""
if git fetch -q "$remote" "$branch" 2>/dev/null; then
  old=$(git rev-parse "$remote/$branch")
  if ! git merge-base --is-ancestor "$old" "$branch"; then
    echo "$remote/$branch ($old) is not an ancestor of $branch ($(git rev-parse --short "$branch")): not a fast-forward. Not pushing." >&2
    exit 2
  fi
fi

if [ -n "$old" ]; then
  git push "$remote" "$branch"
else
  git push -u "$remote" "$branch"
fi

git fetch -q "$remote" "$branch"
new=$(git rev-parse "$remote/$branch")
[ "$new" = "$(git rev-parse "$branch")" ] || {
  echo "$remote/$branch is $new, local $branch is $(git rev-parse "$branch")." >&2
  exit 1
}
echo "Pushed $branch to $remote: ${old:0:7}${old:+..}${new:0:7} (gh account $account)"
