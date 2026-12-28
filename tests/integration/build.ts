/** Builds the real site once. On GitHub, these same files are published after every check passes. */
import { execFileSync } from 'node:child_process';

export default function setup(): void {
  const { INCLUDE_DRAFTS: _drafts, OUT_DIR: _out, NODE_ENV: _mode, VITEST: _vitest, ...env } = process.env;
  execFileSync('npx', ['astro', 'build'], { env, stdio: 'pipe' });
}
