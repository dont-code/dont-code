#!/usr/bin/env node
/**
 * Writes public/build-info.json with the dashboard version and the date/time of
 * the current compilation. Called by the dashboard's npm scripts.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function resolveVersion() {
  if (process.env.BUILD_VERSION) return process.env.BUILD_VERSION;
  if (process.env.VERSION) return process.env.VERSION;

  const tag = spawnSync('git', ['describe', '--tags', '--abbrev=0'], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
  if (tag.status === 0 && tag.stdout.trim()) {
    return tag.stdout.trim().replace(/^v/, '');
  }
  return 'development';
}

async function main() {
  const info = {
    appName: 'Dont-code Dashboard',
    version: resolveVersion(),
    builtAt: new Date().toISOString()
  };
  const target = path.resolve(process.cwd(), 'public/build-info.json');
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, `${JSON.stringify(info, null, 2)}\n`, 'utf8');
  console.log(`[build-info] ${info.appName} ${info.version} (${info.builtAt})`);
}

main().catch((error) => {
  console.error(`generate-dashboard-build-info: ${error.message}`);
  process.exit(1);
});
