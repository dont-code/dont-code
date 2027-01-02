#!/usr/bin/env node
/**
 * Prepare and build ng-xtend app shells against npm-published libraries.
 *
 * `prepare` resolves a dist-tag to exact npm versions, rewrites the workspace
 * dependencies of the apps to those versions, and marks the local library
 * projects as decoupled in rush.json. `build` then compiles only the app
 * shells (host + plugins), never the libraries.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const NPM_PACKAGES = [
  'xt-type',
  'xt-store',
  'xt-components',
  'dc-workflow',
  'xt-plugin-default',
  'xt-plugin-workflow'
];

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

async function readJson(target) {
  return JSON.parse(await fs.readFile(target, 'utf8'));
}

function titleCase(value) {
  return value
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

async function discoverApps(ngXtendDir) {
  const apps = [];

  const hostDir = path.join('apps', 'xt-host');
  const hostAngular = path.join(ngXtendDir, hostDir, 'angular.json');
  if (await exists(hostAngular)) {
    const angular = await readJson(hostAngular);
    if (angular.projects?.host) {
      apps.push({
        dir: hostDir,
        project: 'host',
        output: 'host',
        name: 'Xtend Host',
        publicDir: 'projects/host/public'
      });
    }
  }

  const pluginsDir = path.join(ngXtendDir, 'plugins');
  let entries = [];
  try {
    entries = await fs.readdir(pluginsDir, { withFileTypes: true });
  } catch (error) {
    throw new Error(`Cannot read ng-xtend plugins directory: ${pluginsDir} (${error.message})`);
  }

  const pluginApps = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = path.join('plugins', entry.name);
    const angularPath = path.join(ngXtendDir, dir, 'angular.json');
    const packagePath = path.join(ngXtendDir, dir, 'package.json');
    if (!await exists(angularPath) || !await exists(packagePath)) continue;

    const angular = await readJson(angularPath);
    const pluginProjects = Object.keys(angular.projects ?? {})
      .filter((name) => name.endsWith('-plugin'))
      .sort();
    if (pluginProjects.length === 0) continue;
    if (pluginProjects.length > 1) {
      throw new Error(`Plugin ${entry.name} declares multiple *-plugin Angular projects: ${pluginProjects.join(', ')}`);
    }

    const project = pluginProjects[0];
    pluginApps.push({
      dir,
      project,
      output: project,
      name: `${titleCase(project)} Tester`,
      publicDir: `projects/${project}/public`
    });
  }

  pluginApps.sort((a, b) => a.project.localeCompare(b.project));
  apps.push(...pluginApps);

  if (apps.length === 0) {
    throw new Error(`No ng-xtend app shells discovered under ${ngXtendDir}`);
  }
  return apps;
}

function parseArgs(argv) {
  const args = { ngXtend: process.cwd(), tag: 'latest', mode: undefined, buildConfig: undefined, versionsOut: undefined };
  const keys = new Map([
    ['--ng-xtend', 'ngXtend'],
    ['--tag', 'tag'],
    ['--mode', 'mode'],
    ['--build-config', 'buildConfig'],
    ['--versions-out', 'versionsOut']
  ]);
  for (let i = 0; i < argv.length; i += 1) {
    const key = keys.get(argv[i]);
    if (!key) throw new Error(`Unknown argument: ${argv[i]}`);
    const value = argv[++i];
    if (!value) throw new Error(`Missing value for ${argv[i]}`);
    args[key] = value;
  }
  if (!['prepare', 'build'].includes(args.mode)) throw new Error('--mode must be prepare or build');
  if (!['latest', 'next'].includes(args.tag)) throw new Error('--tag must be latest or next');
  args.ngXtend = path.resolve(args.ngXtend);
  args.buildConfig = args.buildConfig || (args.tag === 'next' ? 'next' : 'production');
  args.versionsOut = args.versionsOut
    ? path.resolve(args.versionsOut)
    : path.join(args.ngXtend, '.release-npm-versions.json');
  return args;
}

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, { stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed with status ${result.status}`);
}

function parseNpmValue(packageName, output) {
  const parsed = JSON.parse(output.trim());
  const value = Array.isArray(parsed) ? parsed[parsed.length - 1] : parsed;
  if (typeof value !== 'string' || !value) {
    throw new Error(`Unexpected npm metadata for ${packageName}: ${output.trim()}`);
  }
  return value;
}

function resolveNpmVersion(packageName, tag) {
  const result = spawnSync('npm', ['view', `${packageName}@${tag}`, 'version', '--json'], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Cannot resolve ${packageName}@${tag} from npm`);
  return parseNpmValue(packageName, result.stdout);
}

function resolveNpmDependency(packageName, version, dependencyName) {
  const result = spawnSync('npm', ['view', `${packageName}@${version}`, `dependencies.${dependencyName}`, '--json'], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Cannot resolve ${dependencyName} for ${packageName}@${version}`);
  return parseNpmValue(`${packageName}.dependencies.${dependencyName}`, result.stdout);
}

async function prepare(args) {
  const apps = await discoverApps(args.ngXtend);
  const versions = {};
  for (const packageName of NPM_PACKAGES) {
    versions[packageName] = resolveNpmVersion(packageName, args.tag);
    console.log(`${packageName}@${args.tag} -> ${versions[packageName]}`);
  }

  // xt-type imports eta/core. pnpm does not hoist transitive dependencies into
  // an app's node_modules, so declare it explicitly for the app-shell builds.
  const etaRange = resolveNpmDependency('xt-type', versions['xt-type'], 'eta');
  console.log(`xt-type@${versions['xt-type']} needs eta@${etaRange}`);

  for (const app of apps) {
    const file = path.join(args.ngXtend, app.dir, 'package.json');
    const pkg = JSON.parse(await fs.readFile(file, 'utf8'));
    for (const section of ['dependencies', 'devDependencies']) {
      for (const [name, declared] of Object.entries(pkg[section] ?? {})) {
        if (versions[name] && String(declared).startsWith('workspace:')) {
          pkg[section][name] = versions[name];
        }
      }
    }
    pkg.dependencies = { ...(pkg.dependencies ?? {}), eta: etaRange };
    await fs.writeFile(file, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  }

  const rushFile = path.join(args.ngXtend, 'rush.json');
  let rush = await fs.readFile(rushFile, 'utf8');
  const decoupled = JSON.stringify(NPM_PACKAGES);
  for (const app of apps) {
    const needle = `"projectFolder": "${app.dir}",`;
    const withDecoupled = `${needle}\n      "decoupledLocalDependencies": ${decoupled},`;
    if (!rush.includes(needle)) throw new Error(`Rush project not found for ${app.dir}`);
    if (!rush.includes(withDecoupled)) rush = rush.replace(needle, withDecoupled);
  }
  await fs.writeFile(rushFile, rush, 'utf8');

  await fs.mkdir(path.dirname(args.versionsOut), { recursive: true });
  await fs.writeFile(args.versionsOut, `${JSON.stringify({
    tag: args.tag,
    versions,
    additionalDependencies: { eta: etaRange },
    apps: apps.map(({ dir, project, output }) => ({ dir, project, output }))
  }, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${args.versionsOut}`);
}

async function build(args) {
  const info = JSON.parse(await fs.readFile(args.versionsOut, 'utf8'));
  const apps = await discoverApps(args.ngXtend);
  console.log(`Building ${apps.length} app shell(s) with npm libraries from dist-tag ${info.tag}`);
  for (const app of apps) {
    const cwd = path.join(args.ngXtend, app.dir);
    const ng = path.join(cwd, 'node_modules', '.bin', 'ng');
    await fs.access(ng);
    const generator = path.join(args.ngXtend, 'scripts', 'generate-build-info.mjs');
    run(process.execPath, [
      generator,
      '--app', app.name,
      '--out', path.join(app.publicDir, 'build-info.json')
    ], { cwd });
    run(ng, [
      'build', app.project,
      `--configuration=${args.buildConfig}`,
      `--output-path=../../dist/latest/${app.output}`,
      '--base-href=/'
    ], { cwd });
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.mode === 'prepare') await prepare(args);
  else await build(args);
}

main().catch((error) => {
  console.error(`prepare-ng-xtend-binaries: ${error.message}`);
  process.exit(1);
});
