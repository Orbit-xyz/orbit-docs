/**
 * Runs every bash block of the quickstart page, in order, against testnet.
 *
 * Needs the Stellar CLI. Identities are created in a temporary config folder,
 * so existing keys on this machine are not touched. A block with an `# Error:`
 * comment must fail with that message.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const page = fs.readFileSync('content/docs/quickstart.mdx', 'utf8');
const blocks = [...page.matchAll(/^( *)```bash\n([\s\S]*?)^ *```/gm)].map(([, indent, code]) =>
  code.replace(new RegExp(`^${indent}`, 'gm'), ''),
);

const script = blocks.map((code, index) => {
  const expected = code.match(/^# Error: \.\.\. (.+)$/m)?.[1];
  const label = `echo "--- block ${index + 1} of ${blocks.length}" >&2\n`;
  if (!expected) return label + code;
  return `${label}if output=$( { ${code}\n} 2>&1 ); then echo "Expected this block to fail" >&2; exit 1; fi
grep -qF '${expected}' <<< "$output" || { echo "$output" >&2; echo "Expected: ${expected}" >&2; exit 1; }`;
});

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-quickstart-'));
try {
  const { status } = spawnSync('bash', ['-euo', 'pipefail', '-c', script.join('\n')], {
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, XDG_CONFIG_HOME: home, XDG_DATA_HOME: home, STELLAR_CONFIG_HOME: home },
  });
  if (blocks.length === 0 || status !== 0) process.exitCode = 1;
  else console.log(`Quickstart passed: ${blocks.length} blocks`);
} finally {
  fs.rmSync(home, { recursive: true, force: true });
}
