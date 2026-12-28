import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.js';

const dir = await mkdtemp(join(tmpdir(), 'relief-demo-'));
const { server, io, store } = await createApp({ DATA_DIR: dir, DEMO_MODE: 'true' });
server.listen(4179, '127.0.0.1', () => console.log('Demo at http://127.0.0.1:4179/walkthrough'));
async function stop() {
  await new Promise(resolve => io.close(resolve));
  await store.close();
  await rm(dir, { recursive: true, force: true });
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
