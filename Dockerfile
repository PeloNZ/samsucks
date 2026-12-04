# Ubuntu amd64 toolchain: Tizen CLI, sdb, Node (dev server, remote), esbuild and tsc.
# Build and run it with scripts/dev.sh. The Tizen tools install into the home
# volume on the first ./scripts/setup.sh.
FROM --platform=linux/amd64 ubuntu:22.04

ARG NODE_VERSION=22.23.0
ARG ESBUILD_VERSION=0.24.0
ARG BIOME_VERSION=2.6.10
ARG SHFMT_VERSION=3.15.0
ARG SHELLCHECK_VERSION=0.12.0
ARG TYPESCRIPT_VERSION=7.0.2
ARG PNPM_VERSION=11.9.0
ARG ACTIONLINT_VERSION=1.7.12
ARG ZIZMOR_VERSION=1.33.1
ARG GITLEAKS_VERSION=8.30.1
ARG TYPOS_VERSION=1.53.0

RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates curl git iproute2 perl python3 unzip zip xz-utils \
      cpio rpm2cpio libkf5itemmodels5 libkf5kiowidgets5 libkchart2 \
 && rm -rf /var/lib/apt/lists/*

# Checkers for scripts/check.sh: Biome (JS/CSS/JSON lint + format), shellcheck and shfmt (shell), actionlint and zizmor (workflows),
# gitleaks (secrets) and typos (spelling).
RUN curl -fsSL "https://registry.npmjs.org/@biomejs/cli-linux-x64/-/cli-linux-x64-${BIOME_VERSION}.tgz" \
      | tar -xz -C /usr/local/bin --strip-components=1 package/biome \
 && curl -fsSL -o /usr/local/bin/shfmt "https://github.com/mvdan/sh/releases/download/v${SHFMT_VERSION}/shfmt_v${SHFMT_VERSION}_linux_amd64" \
 && chmod +x /usr/local/bin/shfmt \
 && curl -fsSL "https://github.com/rhysd/actionlint/releases/download/v${ACTIONLINT_VERSION}/actionlint_${ACTIONLINT_VERSION}_linux_amd64.tar.gz" \
      | tar -xz -C /usr/local/bin actionlint \
 && curl -fsSL "https://github.com/zizmorcore/zizmor/releases/download/v${ZIZMOR_VERSION}/zizmor-x86_64-unknown-linux-gnu.tar.gz" \
      | tar -xz -C /usr/local/bin zizmor \
 && curl -fsSL "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz" \
      | tar -xz -C /usr/local/bin gitleaks \
 && curl -fsSL "https://github.com/crate-ci/typos/releases/download/v${TYPOS_VERSION}/typos-v${TYPOS_VERSION}-x86_64-unknown-linux-musl.tar.gz" \
      | tar -xz -C /usr/local/bin ./typos \
 && curl -fsSL "https://github.com/koalaman/shellcheck/releases/download/v${SHELLCHECK_VERSION}/shellcheck-v${SHELLCHECK_VERSION}.linux.x86_64.tar.xz" \
      | tar -xJ -C /usr/local/bin --strip-components=1 "shellcheck-v${SHELLCHECK_VERSION}/shellcheck"

RUN curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz" \
      | tar -xJ -C /usr/local --strip-components=1 \
 && curl -fsSL "https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-${ESBUILD_VERSION}.tgz" \
      | tar -xz -C /usr/local/bin --strip-components=2 package/bin/esbuild

# tsc type-checks the JSDoc types in app/js (scripts/check.sh).
# pnpm installs ESLint and its plugins from package.json (scripts/check.sh).
RUN npm install -g "typescript@${TYPESCRIPT_VERSION}" "pnpm@${PNPM_VERSION}"

# The Tizen installer refuses to run as root.
RUN useradd -m -s /bin/bash dev
# /work/node_modules is a volume (compose.yaml, check.yml) so Linux packages stay apart from the
# host's. A new volume copies the owner of this directory.
RUN mkdir -p /work/node_modules && chown dev:dev /work /work/node_modules
USER dev
WORKDIR /work
