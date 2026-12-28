// Memory is the source of truth while running; writes go to MongoDB if MONGODB_URI
// is set, otherwise to data/db.json. Run a single server instance.
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';

const NAMES = ['users', 'campaigns', 'needs', 'donations', 'pledges', 'shipments', 'regions', 'ledger'];

export async function createStore({ dir, mongoUri }) {
  const db = Object.fromEntries(NAMES.map((n) => [n, []]));
  let mongo = null;
  const file = path.join(dir, 'db.json');
  let timer = null;
  let writing = Promise.resolve();

  if (mongoUri) {
    const { MongoClient } = await import('mongodb');
    const client = await new MongoClient(mongoUri).connect();
    mongo = client.db();
    for (const n of NAMES) db[n] = await mongo.collection(n).find({}, { projection: { _id: 0 } }).toArray();
    db.ledger.sort((a, b) => a.index - b.index);
  } else {
    await mkdir(dir, { recursive: true });
    try { Object.assign(db, JSON.parse(await readFile(file, 'utf8'))); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }

  const flush = () => {
    clearTimeout(timer);
    timer = null;
    writing = writing.then(async () => {
      await writeFile(file + '.tmp', JSON.stringify(db));
      await rename(file + '.tmp', file);
    }).catch((e) => console.error('Could not save data:', e.message));
    return writing;
  };

  return {
    db,
    backend: mongo ? 'mongodb' : 'json file',
    get: (name, id) => db[name].find((r) => r.id === id),
    put(name, record) {
      const i = db[name].findIndex((r) => r.id === record.id);
      if (i < 0) db[name].push(record); else db[name][i] = record;
      if (mongo) {
        writing = writing
          .then(() => mongo.collection(name).replaceOne({ id: record.id }, { ...record }, { upsert: true }))
          .catch((e) => console.error('MongoDB write failed:', e.message));
      } else timer ??= setTimeout(flush, 150);
      return record;
    },
    close: () => (mongo ? writing : flush()),
  };
}
