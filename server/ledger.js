import { createHash } from 'node:crypto';

export const sha256 = (v) => createHash('sha256').update(v).digest('hex');
export const GENESIS = '0'.repeat(64);
const digest = (e) => sha256(JSON.stringify([e.index, e.ts, e.type, e.data, e.prevHash]));

/** Append-only hash chain. Editing any past entry breaks every hash after it. */
export function createEntry(chain, type, data) {
  const last = chain.at(-1);
  const e = { id: String(chain.length), index: chain.length, ts: Date.now(), type, data, prevHash: last ? last.hash : GENESIS };
  e.hash = digest(e);
  return e;
}

export function verifyChain(chain, donations = []) {
  let prev = GENESIS;
  for (let i = 0; i < chain.length; i++) {
    const e = chain[i];
    if (e.index !== i || e.prevHash !== prev || e.hash !== digest(e))
      return { ok: false, brokenAt: i, reason: `Entry #${i} was changed after it was written.`, length: chain.length };
    prev = e.hash;
  }
  // Cross-check the database against the chain, so editing a donation row is caught too.
  const recorded = new Map(chain.filter((e) => e.type === 'DONATION').map((e) => [e.data.reference ?? e.data.code, e.data.amount]));
  const bad = donations.find((d) => (recorded.get(d.id) ?? recorded.get(d.code)) !== d.amount);
  if (bad) return { ok: false, brokenAt: null, reason: 'A donation no longer matches its ledger entry.', length: chain.length };
  if (recorded.size !== donations.length)
    return { ok: false, brokenAt: null, reason: 'A donation on the ledger is missing from the database.', length: chain.length };
  return { ok: true, length: chain.length, head: prev };
}
