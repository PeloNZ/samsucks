import assert from 'node:assert/strict';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

// Runs a copy of scripts/deploy.sh in a temp tree. Only the TV tools are faked: build.sh and
// package.sh do nothing, and `sdb` is a small shell script that fails on `connect`.
function runDeploy({ sdb }) {
  const root = mkdtempSync(join(tmpdir(), 'deploy-test-'));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'app'));
  mkdirSync(join(root, 'sdk/tools'), { recursive: true });
  for (const f of ['deploy.sh', 'load-env.sh']) copyFileSync(join('scripts', f), join(root, 'scripts', f));
  for (const f of ['build.sh', 'package.sh']) {
    writeFileSync(join(root, 'scripts', f), '#!/usr/bin/env bash\nexit 0\n');
    chmodSync(join(root, 'scripts', f), 0o755);
  }
  writeFileSync(join(root, 'app/config.xml'), '<widget><tizen:application id="TEST.app"/></widget>\n');
  writeFileSync(join(root, '.env'), `TV_IP=192.0.2.9\nTIZEN_STUDIO=${join(root, 'sdk')}\n`);
  writeFileSync(join(root, 'sdk/tools/sdb'), sdb);
  chmodSync(join(root, 'sdk/tools/sdb'), 0o755);
  const r = spawnSync('bash', [join(root, 'scripts/deploy.sh'), '--no-run'], { encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

test('deploy.sh prints "Can\'t reach the TV at <address>" and the sdb output when sdb connect fails', () => {
  const sdb = '#!/usr/bin/env bash\n[ "$1" = connect ] && { echo "cannot reach target"; exit 1; }\nexit 0\n';
  const r = runDeploy({ sdb });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Can't reach the TV at 192\.0\.2\.9:26101/);
  assert.match(r.stderr, /cannot reach target/);
});
