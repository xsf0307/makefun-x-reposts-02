// Validates this repository's POSTS.json (the addresses of the X posts that
// quote or reply to make.fun's posts) and copies it to the output directory,
// as POSTS.json. Standard library only, no network.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '.';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? 'out';

const postsPath = join(botDir, 'POSTS.json');
const raw = readFileSync(postsPath, 'utf8');

let posts;
try {
  posts = JSON.parse(raw);
} catch (error) {
  throw new Error(`POSTS.json is not valid JSON: ${error.message}`);
}

if (!posts || typeof posts !== 'object' || Array.isArray(posts)) {
  throw new Error('POSTS.json must be a JSON object with a "posts" field');
}
if (!Array.isArray(posts.posts)) {
  throw new Error('POSTS.json "posts" must be an array');
}
if (posts.posts.length < 1 || posts.posts.length > 15) {
  throw new Error(
    `POSTS.json "posts" must hold 1 to 15 addresses, got ${posts.posts.length}`,
  );
}
const allowedPrefixes = [
  'https://x.com/',
  'http://x.com/',
  'https://twitter.com/',
  'http://twitter.com/',
];
for (const url of posts.posts) {
  if (typeof url !== 'string' || url.length === 0) {
    throw new Error('POSTS.json "posts" entries must be non-empty strings');
  }
  if (!allowedPrefixes.some((prefix) => url.startsWith(prefix))) {
    throw new Error(
      `POSTS.json "posts" entries must start with https://x.com/ or https://twitter.com/ (http also accepted), got: ${url}`,
    );
  }
}

// Every post must come from one X account, and no two may share an id:
// the competition reads up to 15 posts from a single account, each
// quoting or replying to a different pool post.
let handle = null;
const ids = new Set();
for (const url of posts.posts) {
  const match = /^https?:\/\/(?:x\.com|twitter\.com)\/([^/]+)\/status\/([0-9]+)/.exec(url);
  if (!match) {
    throw new Error(
      `POSTS.json "posts" entries must look like https://x.com/<handle>/status/<id>, got: ${url}`,
    );
  }
  const [, postHandle, postId] = match;
  if (handle === null) {
    handle = postHandle;
  }
  if (postHandle !== handle) {
    throw new Error(
      `POSTS.json "posts" must all come from one X account, got @${handle} and @${postHandle}`,
    );
  }
  if (ids.has(postId)) {
    throw new Error(`POSTS.json "posts" must not repeat a post, got ${url} twice`);
  }
  ids.add(postId);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(postsPath, join(outDir, 'POSTS.json'));
