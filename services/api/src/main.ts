import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { prepareDemoDirectory } from './adapters/local/demo-seed.js';
import { isMissingFile } from './adapters/local/json-database.js';
import { createLocalApplication, localDataPaths } from './composition.js';
import { createLocalApiHandler } from './http/local-api.js';
import { createHttpServer } from './http/server.js';
import { SessionCookies } from './http/session-cookie.js';
import { demoMode, localConfig } from './local-config.js';

const abandonedUploadAgeMs = 24 * 60 * 60 * 1000;

const { host, port, dataDirectory, webRoot } = localConfig;
const serveWeb =
  process.argv.includes('--serve-web') &&
  existsSync(join(webRoot, 'index.html'));

if (demoMode) {
  // The demo recreates its data on start, so make sure nothing else is serving
  // from it (a running demo owns this port) before touching a single file.
  await assertPortFree(host, port);
}
const demoSeed = demoMode
  ? await prepareDemoDirectory(dataDirectory)
  : undefined;
const app = await createLocalApplication({
  dataDirectory,
  ...(demoSeed === undefined ? {} : { seed: demoSeed.state }),
});
const purged = await app.receipts.purgeAbandonedUploads(abandonedUploadAgeMs);
const cookies = new SessionCookies(await loadSessionSecret());

const server = createHttpServer(
  createLocalApiHandler(app, cookies),
  serveWeb ? { webRoot } : {},
);

server.listen(port, host, () => {
  app.logger.info('server.started', {
    url: `http://localhost:${port}`,
    api: `http://localhost:${port}/api/v1`,
    servesWeb: serveWeb,
    dataDirectory,
    purgedUploads: purged,
    demo: demoMode,
  });
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}

/** A per-installation secret so session cookies survive restarts. */
async function loadSessionSecret(): Promise<string> {
  const { sessionSecret } = localDataPaths(dataDirectory);
  try {
    return (await readFile(sessionSecret, 'utf8')).trim();
  } catch (error) {
    if (!isMissingFile(error)) {
      throw error;
    }
    const secret = randomBytes(32).toString('hex');
    await mkdir(dataDirectory, { recursive: true });
    await writeFile(sessionSecret, secret, { mode: 0o600 });
    return secret;
  }
}

async function assertPortFree(address: string, listenPort: number) {
  await new Promise<void>((resolve, reject) => {
    const probe = createServer();
    probe.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        console.error(
          `Port ${listenPort} is already in use, so the demo was not started and its data was not touched. Stop the other ClaimFlow API (Ctrl+C in its terminal) and try again.`,
        );
        process.exit(1);
      }
      reject(error);
    });
    probe.listen(listenPort, address, () => probe.close(() => resolve()));
  });
}
