import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

// Cache the production app shell, including lazy routes, before announcing offline readiness.
function offlineShell() {
  return {
    name: 'aegis-relief-offline-shell',
    apply: 'build',
    async writeBundle({ dir }) {
      const names = (await readdir(path.join(dir, 'assets'))).filter(n => /\.(js|css)$/.test(n)).sort();
      const paths = JSON.stringify(['/', ...names.map(n => '/assets/' + n)]);
      const worker = await readFile('public/sw.js', 'utf8');
      const version = createHash('sha256').update(paths).update(worker).digest('hex').slice(0, 12);
      await writeFile(path.join(dir, 'sw.js'), worker.replace('dev-shell', version).replace("['/']", paths));
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwind(), offlineShell()],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'realtime', test: /node_modules\/(socket.io-client|engine.io-client|socket.io-parser)\// }] } },
    },
  },
  server: { proxy: { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000', '/socket.io': { target: 'http://localhost:4000', ws: true } } },
});
