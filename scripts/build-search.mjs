import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const blogDirectory = resolve('dist/blog');
const htmlFiles = [];

function collectHtml(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      collectHtml(path);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      htmlFiles.push(path);
    }
  }
}

collectHtml(blogDirectory);
const hasArticlePages = htmlFiles.some((path) => readFileSync(path, 'utf8').includes('data-pagefind-body'));
if (!hasArticlePages) {
  console.log('No article pages found. Skipping Pagefind index generation.');
  process.exit(0);
}

const pagefindRunner = resolve('node_modules/pagefind/lib/runner/bin.cjs');
const result = spawnSync(
  process.execPath,
  [pagefindRunner, '--site', 'dist', '--glob', 'blog/**/*.html'],
  { stdio: 'inherit' },
);
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
