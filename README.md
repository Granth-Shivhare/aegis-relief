# ReliefChain

**SKYVEX ’27 · Team Gryffindor · Digital Trust, Finance & Governance**

A volunteer counts eight food kits. The camp counts seven. ReliefChain holds the shipment for review and lets the NGO confirm only the units it can account for. The donor sees the outstanding balance.

[Pitch and pilot plan](PITCH_NOTES.md) · [Architecture and data limits](docs/architecture.md)

## Run it
Needs Node 20 or newer.

```bash
npm install
npm run build
npm start          # open http://localhost:4000
```
While developing: `npm run dev` (open http://localhost:5173). Tests: `npm test`. Reset sample data: `npm run reset`, then restart.

**Demo mode is on by default**: sample campaigns, simulated payments, one-click logins (password `demo1234`), and a tamper button.
Set `DEMO_MODE=false` before putting it on a public address, or anyone can sign in as admin. See `.env.example`.

## Demo for judges

Run `npm run build` and `node scripts/demo.js` for a fresh, local-only demo at [the interactive walkthrough](http://127.0.0.1:4179/walkthrough). This uses temporary data and ignores production credentials. The sliders illustrate the same arithmetic used by the server. They never modify records.

For the integrated workflow, use separate browser profiles for the camp, volunteer and NGO.

1. Report 10 food kits. Keep the private ND code with the camp. As NGO, verify at ₹500 per kit.
2. Donate ₹5,000 in demo mode and save the DN code. As NGO, order the kits. As supplier, dispatch and copy the QR label text.
3. As volunteer, claim the shipment. Open the ND tracking page in the camp browser. Both forms must load before disconnecting.
4. Save 8 in the volunteer dashboard and 7 on the camp page. Reconnect both browsers. Share the four-digit code only after checking the handover.
5. Submit the QR text, code and a fictional photo. Use simulated location in demo mode. The NGO sees 7 agreed, 1 disputed, 2 still due.
6. Verify with the camp, enter a public reason without personal information and confirm 7. Check the DN page for 7 of 10. Release the remaining 3 only when stock is ready. Repeat pickup with fresh counts and a new code. No second order or charge is created.

## Verification

Run `npm test` for API and rule tests. With Google Chrome installed, run `npm run build`, `npm install --no-save --package-lock=false playwright` and `node --test test/browser.mjs` for an optional browser check. It uses a temporary database, synthetic evidence and simulated network loss. No field performance is claimed.

## What is in it
| Area | Features |
|---|---|
| Reporting | No account needed, GPS or map pin, photo, voice input, SOS button, SMS format, offline queue, Hindi |
| Trust | NGO verification, duplicate detection, "I see this too", NGO and supplier accounts need admin approval |
| Deciding | Explainable 0-100 priority score, donor and campaign preferences first, then urgency |
| No waste | Goods pledges capped at what is still needed |
| Delivery | Separate counts, QR, 500 m location check, photo, recipient code, partial approval and restock |
| Proof | SHA-256 hash chain, tamper check, ledger download, donation tracking, printable acknowledgement, optional on-chain anchor |
| Insight | Live map, charts, NDMA SACHET and USGS alerts, Sphere-based relief planner |
| Everywhere | Phone to desktop, light and dark, installable, live updates over Socket.IO |

## Real, simulated, untested
- **Tested here:** API tests (`npm test`), a full browser journey, and anchoring against a local test chain.
- **Simulated in demo mode:** payments, SMS sending, campaigns and organisations.
- **Written but not tried against the real service:** MongoDB Atlas, Razorpay, Cloudinary, an inbound SMS webhook, a public testnet,
  the SACHET/USGS feeds, map tiles. Try each with your own keys before presenting it as working.
- **Not tried on a physical phone:** camera scanning and GPS. Both need `https://` (or `localhost`).

## Honest limits (say these if asked)
- The ledger is a hash chain, not a public blockchain. It exposes edits. Someone with full database access could rebuild
  the whole chain; anchoring the latest hash on-chain is what closes that gap.
- GPS can be spoofed and a recipient code can be shared. The checks raise the cost of fraud, they do not end it.
- One server instance only. Rate limits and pending payments live in memory.
- Before real money: a payment webhook, registration/legal review for collecting donations, and a privacy policy.

## Deploy
Any Node host (Render, Railway, a VPS). Build: `npm install && npm run build`. Start: `npm start`.
Set `JWT_SECRET`, and `MONGODB_URI` if the host's disk is wiped on restart.

## Layout
```
server/     API (app.js), rules (logic.js), hash chain, storage, alert feeds, anchoring
src/        React app: pages/, components/
contracts/  ReliefAnchor.sol      scripts/  deploy-anchor.js      test/  API tests
```
