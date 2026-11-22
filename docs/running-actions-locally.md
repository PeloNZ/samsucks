# Running the GitHub workflows locally with act

Run the three workflows in `.github/workflows/` on your machine with [nektos/act](https://github.com/nektos/act), before you push.

| Workflow | Trigger on GitHub | What the local run proves |
| --- | --- | --- |
| `check.yml` | pull request, push to `main` | The Dockerfile builds and `check.sh` passes in the image. |
| `tizen-cache.yml` | push to `main` (Tizen files), weekly, manual | The Tizen CLI installs as the runner user, the cache saves, and a second run restores it and skips the install. |
| `release.yml` | tag `vX.Y.Z` | The tag check, `check.sh`, the cache restore, signing and the `gh release create` call run in order. A wrong tag stops at the first step. |

## Requirements

- Docker (tested with OrbStack on an Apple Silicon Mac) and `act` 0.2.89 or newer.
- About 10 GB of free disk. The Tizen install is 4 GB in `/tmp/dev-home`. The cache copy is 2.7 GB in `~/.cache/actcache`.
- `build/downloads/` holds the Tizen installer. `setup.sh` or `install-tizen.sh` puts it there.

## Set up once

Build the local runner image:

    docker build --platform linux/arm64 -t samsucks-act-runner tools/act

On an amd64 machine, use `linux/amd64` here and in `.actrc`.

The image adds the `runner` user (uid 1001) that a GitHub runner has, and a stub `gh`. The stub prints its arguments and fails when the `.wgt` file is missing or empty. A local run therefore never publishes a Release.

`.actrc` in the repo root holds the `act` options:

| Option | Reason |
| --- | --- |
| `--container-architecture linux/arm64` | The job container runs natively. In an emulated amd64 container, `tar` fails with "Function not implemented" and the cache save fails. The Tizen install container stays amd64. |
| `-P ubuntu-latest=samsucks-act-runner` | Use the image above. |
| `--pull=false` | The image exists only on your machine. Without this option, `act` tries to pull it from Docker Hub and fails. |
| `--bind` | Mount the repo at the same path, so the workflow's nested `docker run -v "$PWD":/work` finds it. |
| `--env RUNNER_TEMP=/tmp` | `act` leaves `RUNNER_TEMP` empty. A GitHub runner sets it. |
| `--container-options --user 1001:1001 --group-add 0 -e HOME=/home/runner -v /tmp:/tmp` | The Tizen installer refuses to run as root. Group 0 gives the Docker socket access. Sharing `/tmp` lets the job container and the nested `docker run` see the same files. |

## Run a workflow

Use the wrapper, not `act` directly:

    tools/act/run.sh <workflow-file> <event> [act options]

The workflows mount `/etc/passwd` into the install container so the runner uid has a name. Under `act`, that path is the Docker host's file, which has no uid 1001. The wrapper runs a temporary copy of the workflow that mounts a passwd file with the `runner` user. No other line changes.

The first run must fetch the actions from GitHub:

    ACT_ONLINE=1 tools/act/run.sh check.yml pull_request

After that, the wrapper uses the cached actions (`--action-offline-mode`).

### check.yml

    tools/act/run.sh check.yml pull_request

Takes about 2.5 minutes. The Docker build takes 2 minutes. `check.sh` takes 5 seconds.

### tizen-cache.yml

Run it twice.

    echo '{}' > /tmp/dispatch.json
    rm -rf /tmp/dev-home
    tools/act/run.sh tizen-cache.yml workflow_dispatch -e /tmp/dispatch.json   # cold
    rm -rf /tmp/dev-home
    tools/act/run.sh tizen-cache.yml workflow_dispatch -e /tmp/dispatch.json   # hit

- Cold: "Cache not found", the install takes about 13 minutes, then "Cache saved with key: tizen-cli-6.1-linux-amd64" (2.5 minutes).
- Hit: "Cache restored from key: tizen-cli-6.1-linux-amd64" (46 seconds). The image build, install and save steps are skipped.

Remove `/tmp/dev-home` before each run. A leftover install hides a missing or broken restore.

### release.yml

The release job needs the cache from the `tizen-cache.yml` cold run. Without it, the job installs Tizen again (13 minutes).

Use a throwaway certificate, never the real author certificate (ADR 0005). The legacy encryption flags are needed because the Tizen tools cannot read the OpenSSL 3 and 4 default.

    openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/k.pem -out /tmp/c.pem -days 2 -subj "/CN=act-throwaway"
    openssl pkcs12 -export -inkey /tmp/k.pem -in /tmp/c.pem -out /tmp/throwaway.p12 -name act \
      -passout pass:actpass -certpbe PBE-SHA1-3DES -keypbe PBE-SHA1-3DES -macalg sha1
    echo '{"ref":"refs/tags/v0.1.0","ref_name":"v0.1.0","ref_type":"tag"}' > /tmp/tag-match.json
    echo '{"ref":"refs/tags/v9.9.9","ref_name":"v9.9.9","ref_type":"tag"}' > /tmp/tag-mismatch.json

Matching tag (use the version in `app/config.xml`):

    rm -rf /tmp/dev-home
    tools/act/run.sh release.yml push -e /tmp/tag-match.json \
      -s GITHUB_TOKEN=dummy -s TIZEN_CERT_PASSWORD=actpass \
      -s TIZEN_AUTHOR_P12_BASE64="$(base64 < /tmp/throwaway.p12 | tr -d '\n')"

Expect every step to pass, including `gh stub (act): release create v0.1.0 build/samsucks.wgt --verify-tag --title v0.1.0 --generate-notes`. The run takes about 6 minutes. `build/samsucks.wgt` is signed with the throwaway certificate.

Wrong tag:

    tools/act/run.sh release.yml push -e /tmp/tag-mismatch.json \
      -s GITHUB_TOKEN=dummy -s TIZEN_CERT_PASSWORD=actpass -s TIZEN_AUTHOR_P12_BASE64=unused

Expect `::error::Tag v9.9.9 is version 9.9.9, but app/config.xml is version 0.1.0.` at the first step, and no build.

Always pass `-s GITHUB_TOKEN=dummy` to `release.yml`, so the job cannot hold a real token. A dummy token makes `act` unable to clone actions, so fetch them first with `ACT_ONLINE=1` on `check.yml`.

## What act cannot check

- **Docker layer cache.** `check.yml` and `release.yml` use `cache-from: type=gha`. BuildKit rejects a token that is not a GitHub-signed token, and `act` has no GitHub cache service. Do not set `ACTIONS_RUNTIME_TOKEN`. The build runs uncached and prints the warning "ACTIONS_RUNTIME_TOKEN not set". Check the layer cache on the first PR on GitHub.
- **Real signing and the "keystore password was incorrect" case.** A throwaway certificate proves the workflow wiring and the profile creation from env vars on a fresh home. Signing with the real author certificate happens only on GitHub.
- **Publishing the Release.** The `gh` stub replaces it. The flags are valid: they appear in `gh release create --help`.
- **Cache scope.** GitHub lets a tag run restore only caches saved on its own ref or on the default branch. `act` has one flat cache, so it cannot show that the `main` seed reaches a tag run.
- **Permissions.** `act` does not enforce the `permissions:` blocks.

## Clean up

    rm -rf /tmp/dev-home /tmp/act-passwd /tmp/act-home
    docker ps -a --filter name=act-        # remove stopped act containers with docker rm -f
    rm -rf ~/.cache/actcache               # the saved Tizen cache (2.7 GB)

## Errors and causes

| Message | Cause | Fix |
| --- | --- | --- |
| `Do not install as 'root' user` | The job container runs as root. | Keep `--user 1001:1001` in `.actrc`. |
| `whoami: cannot find name for user ID 1001`, then `Invalid the destination directory` | The Docker host's `/etc/passwd` has no uid 1001. | Run through `tools/act/run.sh`. |
| `mkdir: Permission denied` in "Prepare the Tizen home" | `RUNNER_TEMP` is empty. | Keep `--env RUNNER_TEMP=/tmp`. |
| `EACCES ... mkdir '/.docker/buildx/certs'` | The job user has no writable home. | Keep `-e HOME=/home/runner`. |
| `permission denied while trying to connect to the docker API` | The job user cannot open the Docker socket. | Keep `--group-add 0`. |
| `Failed to save: tar ... Function not implemented` | The job container is emulated amd64. | Keep `--container-architecture linux/arm64` on Apple Silicon. |
| `failed to configure gha cache exporter: token is malformed` | `ACTIONS_RUNTIME_TOKEN` is set to a non-GitHub token. | Remove the variable. |
| `Invalid file or password: /author/samsucks.p12` | The throwaway certificate uses the OpenSSL default encryption. | Make it with the legacy flags above. |
| `authentication required` while cloning an action | A dummy `GITHUB_TOKEN` is set and the action is not cached. | Run once with `ACT_ONLINE=1` and no dummy token. |
| `gh: command not found` | The image is not `samsucks-act-runner`. | Rebuild the image and check `-P` in `.actrc`. |
