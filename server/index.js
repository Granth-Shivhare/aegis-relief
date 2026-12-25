import 'dotenv/config';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 4000;
const isDemo = process.env.DEMO_MODE !== 'false';
if (!isDemo && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16)) {
  console.error('Refusing to start with DEMO_MODE=false and missing/weak JWT_SECRET (min 16 characters).');
  process.exit(1);
}
const { server, store } = await createApp();
server.listen(port, () => {
  console.log(`ReliefChain API on http://localhost:${port}  (storage: ${store.backend})`);
  if (process.env.DEMO_MODE !== 'false') console.log('Demo mode: sample data, simulated payments, demo logins. Set DEMO_MODE=false for real use.');
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await store.close(); process.exit(0); });
