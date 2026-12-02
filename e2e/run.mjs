// Runs the Playwright suite only if its dedicated ports are free, so the tests
// can never talk to somebody else's server (for example `npm run dev`).
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

const ports = [3101, 5174];

function isFree(port) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
  });
}

const busy = [];
for (const port of ports) {
  if (!(await isFree(port))) {
    busy.push(port);
  }
}
if (busy.length > 0) {
  console.error(
    `End-to-end tests need ports ${ports.join(' and ')}, but ${busy.join(' and ')} ` +
      'in use. Stop whatever is using them and run again.',
  );
  process.exit(1);
}

const child = spawn(
  process.execPath,
  ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)],
  { stdio: 'inherit' },
);
child.on('exit', (code) => process.exit(code ?? 1));
