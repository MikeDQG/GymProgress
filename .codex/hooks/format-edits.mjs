import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const root = realpathSync(join(import.meta.dirname, '..', '..'));
const event = JSON.parse(readFileSync(0, 'utf8'));
const [header, ...changes] =
  typeof event.tool_response === 'string' ? event.tool_response.split(/\r?\n/) : [];

if (
  event.hook_event_name !== 'PostToolUse' ||
  event.tool_name !== 'apply_patch' ||
  typeof event.cwd !== 'string' ||
  header !== 'Success. Updated the following files:'
) {
  process.exit(0);
}

const cwd = realpathSync(event.cwd);
const files = new Set();
for (const change of changes) {
  const filename = /^[AM] (.+)$/.exec(change)?.[1];
  if (!filename) continue;

  const target = resolve(cwd, filename);
  const projectPath = relative(root, target).split(sep).join('/');
  if (
    !/^(frontend|backend)\/src\/(?:[^/.][^/]*\/)*[^/.][^/]*\.(ts|tsx|css|html)$/.test(projectPath)
  ) {
    continue;
  }

  const file = lstatSync(target, { throwIfNoEntry: false });
  if (file?.isFile() && file.nlink === 1 && relative(target, realpathSync(target)) === '') {
    files.add(target);
  }
}

if (files.size === 0) process.exit(0);

const prettier = join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs');
if (!existsSync(prettier)) {
  console.error('Lokalni Prettier manjka. Iz korena repozitorija zaženi npm ci.');
  process.exit(1);
}

const result = spawnSync(process.execPath, [prettier, '--write', '--', ...files], {
  cwd: root,
  stdio: ['ignore', 'ignore', 'inherit'],
  windowsHide: true,
});

if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
