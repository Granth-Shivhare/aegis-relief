# ReliefChain

Disaster relief you can trace: report a need, verify it, fund it, deliver it, prove it arrived.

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

## 3-minute demo for judges
Use two browser windows side by side (one normal, one private).
1. **Report** a need without logging in. Keep the tracking code. Try reporting the same one again to show duplicate detection.
2. **NGO** login: verify it.
3. **Donate** to it. Keep the DN- code.
4. **NGO**: place the order with the supplier.
5. **Supplier**: mark dispatched, show the QR label, press "Copy QR text".
6. **Volunteer**: "I will deliver this". Paste the QR text (or scan it), enter the 4-digit code from the report's Track page,
   add any photo, tick "pretend I am at the drop point", confirm.
7. **Track** the DN- code: the donation is followed to delivery.
8. **Admin** > Transparency page: "secretly edit a donation". The record turns red. Restore it.

## What is in it
| Area | Features |
|---|---|
| Reporting | No account needed, GPS or map pin, photo, voice input, SOS button, SMS format, offline queue, Hindi |
| Trust | NGO verification, duplicate detection, "I see this too", NGO and supplier accounts need admin approval |
| Deciding | Explainable 0-100 priority score, automatic matching of money to the most urgent gap |
| No waste | Goods pledges capped at what is still needed |
| Delivery | Supplier orders, volunteer pickup, stop ordering, directions, QR + 500 m GPS check + photo + recipient code, NGO review of flags |
| Proof | SHA-256 hash chain, tamper check, ledger download, donation tracking, printable acknowledgement, optional on-chain anchor |
| Insight | Live map, charts, NDMA SACHET and USGS alerts, Sphere-based relief planner |
| Everywhere | Phone to desktop, light and dark, installable, live updates over Socket.IO |

## Real, simulated, untested
- **Tested here:** API tests (`npm test`), a full browser journey, and anchoring against a local test chain.
- **Simulated in demo mode:** payments, SMS sending, campaigns and organisations.
- **Written but not tried against the real service:** MongoDB Atlas, Razorpay, Cloudinary, Twilio, a public testnet,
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
