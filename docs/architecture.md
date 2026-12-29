# ReliefChain architecture

React screens in `src/` use the Express API in `server/app.js`. Socket.IO signals changes and clients reload the relevant view. The backend uses one in-memory instance with a JSON-file store by default or optional MongoDB persistence. It does not support multiple writers or transaction-safe settlement.

## Shipment lifecycle

The NGO orders funded units once. Supplier dispatch or a received goods pledge makes the shipment available for pickup. The assigned volunteer and the holder of the private need reference enter counts separately. Rescue bypasses the goods count and procurement steps.

Each handover has a round number. Its first count per side is immutable. A repeated identical write returns success during that round. A conflicting write or stale round fails. A restart rotates the camp token and recipient code. If a participant loses access, the NGO can reset the handover after checking with the camp.

The shared rule in `server/logic.js` takes the smaller count as agreed, the absolute difference as disputed and the remaining quantity less the larger count as due. These are proposed quantities until review. A wrong QR stops submission. Missing or repeated photo evidence, a wrong code, distance over 500 rounded metres, disagreement or a partial delivery triggers NGO review. Only count discrepancies or partial receipts with all other checks passing allow approval up to the lower count with a public reason. Failed evidence requires a fresh handover. The assigned volunteer can request NGO follow-up after saving a count. A late camp response clears the alert and preserves both counts. Escalation gives no delivery credit. Zero accepted requires another attempt.

Only accepted units increment the need. A partial acceptance moves the shipment to `awaiting_stock`. The NGO releases the balance after checking stock. The same order stays funded. The system has no replacement purchase or insurance workflow.

## Offline and privacy boundaries

The production worker caches application files. It excludes API data, upload paths and private tracking URLs. Open each handover online first. The browser stores pending counts locally, including a one-attempt camp token where needed. Keep devices private. Counts retry on reconnection and periodically while the app is open. Photos, location and final proof require connectivity. The separate offline report queue can contain personal details. Clear shared devices after synchronization.

NGO and admin sessions can retrieve locally stored evidence. Cloud hosting requires its own access controls. The demo accounts are public and must only use fictional records. Real pilots need organization isolation, identity checks, a retention policy and permission to collect evidence.

Public donation events use an independent reference. Older exports hide names and tracking codes while server verification uses the original records. Historic copies already shared cannot be recalled. The SHA-256 audit chain detects inconsistencies in stored history. Optional external anchoring does not establish what happened at a physical location.

## Regional exercises

In demo mode, the server seeds one record per exercise in the regions collection. Inventory units are food kits. A pending transfer reduces available surplus at its origin and covers part of the requested gap at its destination. The database stock changes only after the assigned volunteer picks up and the NGO confirms an exact receipt or explicitly records a loss with a public reason. Loss resolution deducts all dispatched units, credits only the actual receipt and reopens the shortage. A returned or cancelled transfer releases both holds. Updates use synchronous validation and a single regional document on the single-instance server. Multi-process writes would require atomic conditional updates. Transfer events also appear on the public ledger.

The sandbox uses the same planning rule with independent, fixed initial values. Only the shared register requires an approved role. Public demo roles and seeded report codes are intentionally switchable for a presentation. Never enter private records on the shared demo. Demo mode must stay separate from any production database.

## Independent checks

For non-rescue deliveries the server samples each proof with a default 10% probability (AUDIT_PERCENT between 0 and 100). It also selects the third or later submission by a volunteer at the same normalized place and rounded coordinates, the sixth or later submission in a rolling hour, and cases requested by the camp. These are screening rules. Retries count as submissions. A place is only a proxy for a camp. The server compares exact photo hashes against prior submissions, including failed attempts.

Normal evidence failures require a retry. If the other checks pass, a selected case enters audit_pending before any new delivery credit. Disputed quantities first require NGO review. Only an approved auditor can release the proposed quantity, or return the case to awaiting_stock with zero new credit and a mandatory follow-up check. A returned case needs physical stock confirmation before another pickup. The ledger records holds and decisions. A human must independently consult a register or witness. Shared demo accounts cannot verify identity or stop collusion.
