'use strict';
// Run with: node --test tests/kcard.test.js
// A fake Kaneo server answers the requests kcard makes. No real board is used.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const KCARD = path.join(__dirname, '..', 'kcard');

function fakeBoard() {
  const comments = [];
  const bodies = {};
  const tasks = [];
  for (let i = 1; i <= 7; i++) {
    tasks.push({ id: 't' + i, number: i, projectId: 'p1', title: 'card ' + i, status: i <= 3 ? 'to-do' : 'done', priority: 'no-priority', position: i });
  }
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      const url = new URL(req.url, 'http://x');
      const send = (status, obj) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      const p = url.pathname;
      if (p === '/api/health') return send(200, { ok: true });
      if (p === '/api/auth/sign-in/email') return send(200, { token: 'tok' });
      if (p === '/api/workspace') return send(200, [{ id: 'w1', slug: 'ws' }]);
      if (p === '/api/project' && req.method === 'GET') return send(200, [{ id: 'p1', slug: 'TST', name: 'tst' }]);
      if (p === '/api/project' && req.method === 'POST') {
        bodies.project = JSON.parse(body);
        return send(200, { id: 'p2', slug: bodies.project.slug, name: bodies.project.name });
      }
      if (p === '/api/task/tasks/p1') {
        const page = Number(url.searchParams.get('page') || 1);
        const size = 3;
        const slice = tasks.slice((page - 1) * size, page * size);
        const cols = [
          { name: 'To Do', slug: 'to-do', tasks: slice.filter((t) => t.status === 'to-do') },
          { name: 'In Progress', slug: 'in-progress', tasks: [] },
          { name: 'Done', slug: 'done', tasks: slice.filter((t) => t.status === 'done') },
        ];
        return send(200, { data: { columns: cols }, pagination: { total: tasks.length, page, totalPages: Math.ceil(tasks.length / size) } });
      }
      const ticket = p.match(/^\/api\/task\/by-ticket-id\/TST-(\d+)$/);
      if (ticket) {
        const t = tasks.find((x) => x.number === Number(ticket[1]));
        return t ? send(200, t) : send(404, { message: 'Not found' });
      }
      const note = p.match(/^\/api\/comment\/(t\d+)$/);
      if (note && req.method === 'POST') {
        comments.push({ task: note[1], content: JSON.parse(body).content });
        return send(200, {});
      }
      if (note) return send(200, []);
      if (p.startsWith('/api/external-link/task/')) return send(200, []);
      send(404, { message: 'no route ' + p });
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, comments, bodies }));
  });
}

function sandbox(port) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'kcard-home-'));
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'kcard-repo-'));
  const git = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: repo });
  git('init', '-q');
  fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
  git('add', 'a.txt');
  git('commit', '-q', '-m', 'add a');
  const env = {
    PATH: process.env.PATH,
    HOME: home,
    KCARD_HOME: home,
    KCARD_API: 'http://127.0.0.1:' + port + '/api',
    KCARD_ORIGIN: 'http://127.0.0.1:' + port,
    KCARD_EMAIL: 'a@b.c',
    KCARD_PASSWORD: 'x',
  };
  // Async on purpose: the fake board runs in this process and must keep answering.
  const run = (args, opts = {}) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [KCARD, ...args], {
        cwd: opts.cwd || repo,
        env: Object.assign({}, env, opts.env),
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => (stdout += d));
      child.stderr.on('data', (d) => (stderr += d));
      child.on('close', (status) => resolve({ status, stdout, stderr }));
      child.stdin.end(opts.input || '');
    });
  return { home, repo, run, env };
}

test('version prints the version', async () => {
  const board = await fakeBoard();
  try {
    const r = await sandbox(board.port).run(['version']);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /kcard 0\.1\.0/);
  } finally {
    board.server.close();
  }
});

test('an explicit ticket id selects that card', async () => {
  const board = await fakeBoard();
  try {
    const r = await sandbox(board.port).run(['note', 'TST-2', 'explicit id']);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(board.comments[0].task, 't2');
  } finally {
    board.server.close();
  }
});

test('the Stop hook blocks once when files changed and the board is up', async () => {
  const board = await fakeBoard();
  try {
    const box = sandbox(board.port);
    const input = JSON.stringify({ cwd: box.repo, session_id: 'up' });
    await box.run(['hook-session-start'], { input });
    fs.appendFileSync(path.join(box.repo, 'a.txt'), 'change\n');
    const first = await box.run(['hook-stop'], { input });
    assert.match(first.stdout, /"decision":"block"/);
    const second = await box.run(['hook-stop'], { input });
    assert.equal(second.stdout, '');
  } finally {
    board.server.close();
  }
});

