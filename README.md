# ReliefChain

**SKYVEX ’27 · Team Gryffindor · Digital Trust, Finance & Governance**

A volunteer counts eight food kits. The camp counts seven. ReliefChain holds the shipment for review and lets the NGO confirm only the units it can account for. The donor sees the outstanding balance.

[Pitch and pilot plan](PITCH_NOTES.md) · [Architecture and data limits](docs/architecture.md)

[One-minute judge demo](https://aegis-relief-1dce.onrender.com/judge) · [Captioned video](https://aegis-relief-1dce.onrender.com/judge.mp4) · [Pilot protocol](docs/field-pilot.md) · [Market and costs](docs/market.md)

The judge exercise sends two scripted approval attempts to the actual server policy without changing shared records. Use the Auditor demo role for a separate spot check. Delivery samples can be held, so the donor may have to wait for an auditor even after NGO review.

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
   If the camp cannot respond, the volunteer can request NGO follow-up after syncing their count. A late camp submission clears this alert.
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

## SKYVEX ’27 exercises

- [Bhopal flood simulator](https://aegis-relief-1dce.onrender.com/operations) starts with 100 kits reserved for local use, 80 spare and two camps short by 60 and 20. Block the school road to see the residual gap. The simulator never writes to the shared register.
- [Regional team](https://aegis-relief-1dce.onrender.com/operations?team=1) lets you choose a fictional NGO, two volunteers, a supplier, a sponsor and camp tracking pages. Each role button changes the signed-in demo account. Use different browser profiles to keep sessions separate.
- As the NGO, choose the volunteer and reserve stock. Switch to that volunteer to pick it up. Return to the NGO and enter the receipt quantity. A mismatch leaves the transfer open for a recount. For a confirmed loss enter the actual receipt, select Record confirmed loss and provide a public reason. This releases the holds and leaves missing kits outstanding. If a delivery fails, confirm physical return before freeing reserved stock. Use another region if a previous demo already used the surplus.
- [Sponsor report](https://aegis-relief-1dce.onrender.com/operations?report=1) exports a CSV or printable snapshot. The food kit exercise is independent of the cash-funded shipment ledger. Stock cover assumes a constant daily rate and excludes promised incoming goods.
- [Timed review](https://aegis-relief-1dce.onrender.com/practice) compares two layouts using fictional counts. Only the participant can download their results. The app does not upload them.
- [One-minute captioned tour](https://aegis-relief-1dce.onrender.com/tour.mp4) shows both workflows.

All 18 regional exercises, 54 food stores and 90 regional user accounts are synthetic. Three earlier campaigns and five general demo roles remain available. Locations are approximate examples. A transfer suggestion does not establish route safety. Offline support covers initial need reports and handover counts, not transfers or photo uploads.

The review score is a sorting aid. Location and reused photos contribute 25 points each, a count or code disagreement 20 each, and other issues 10 each, capped at 100. Every flagged delivery needs human review. Hindi and English text hints use simple rules after typing or browser dictation. Users must check and accept suggestions. The WhatsApp link shares a public simulation URL only.

## Disaster digital twin

[Run the drill](https://aegis-relief-1dce.onrender.com/twin) or read the [model, demonstration and limitations](docs/digital-twin.md). Local calculations use fictional data.

## Proxy configuration

Direct deployments ignore forwarded IP headers by default. Render defaults to one trusted hop. Set TRUST_PROXY_HOPS only to the verified number of reverse proxies on every path to the server. Keep the origin inaccessible to direct clients when trusting a proxy.
