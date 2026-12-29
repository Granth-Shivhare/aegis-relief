# Demonstrating the Bhopal drill

Open [/twin](https://aegis-relief-1dce.onrender.com/twin) without an account. This is a fictional district, separate from the 18 shared regional exercises. It cannot contact or dispatch real responders.

1. Select C06. Read its three usage observations and route. Compare the first two plans. Under default inputs, 18 trucks leave 63 kits short versus 181 in camp order. The model spends ₹810 more and reaches 11 urgent camps versus 7.
2. Approve the drill to animate a single wave. Closing the north bridge clears approval and forces eastbound traffic south. Optimized cost increases from ₹8,420 to ₹9,550.
3. Simulate SOS at C06. Close the south bridge. All 24 eastern camps become isolated. Reopen a bridge to find a driver. The SOS is a visit request and can displace supplies. Review the proposal before approving again.
4. Change supply type or demand. Export the JSON for inspection. Reset to reproduce the pitch. These plans stay in the browser and do not move shared stock.
5. In Transparency, inspect the ledger and expand review alerts. Discuss legitimate repeat orders, old resolved flags and the 200-entry window. Use the delivery walkthrough to explain independent counts.

## Architecture

    Three synthetic daily observations per camp → weighted daily rate → horizon gap
    Open road graph → Dijkstra from three warehouses → travel time matrix
    Driver capacity + shortage + SOS + times → Hungarian assignment → proposed trips
    Coordinator approval → browser animation and JSON export
    Separate server ledger → latest public records → rule checks → human review
    Optional aligned image pair → local canvas RGB difference → human inspection

Each depot has a separate preloaded fleet. One truck visits at most one camp and each camp receives at most one truck. No returns, time windows, live traffic or simultaneous multi-product loads. Distances are fictional travel minutes. A weighted moving average emphasizes recent use. This is deterministic operations research. Forecast accuracy needs field evaluation. No trained AI model or live satellite feed is involved.

## Suggested rehearsal roles

Choose roles based on who actually did the work. One person frames the NGO problem, a second runs the bridge drill, a third explains the delivery audit, and a fourth covers tests and limitations.

**Why pay more?** The score favors urgent coverage. This plan spends more to get supplies to additional camps. A budget cap would require another constraint.

**What if the forecast is wrong?** Use the demand control to stress test the plan. A coordinator should check actual stock before any decision.

**Can a photo prove receipt?** No. Reused evidence prompts review. Independent counts also need physical checks. Aligned aerial photographs can show visual changes, including shadows, and need interpretation.

**What works offline?** After the production shell is cached, the drill computes locally. Shared transfers and final delivery checks need connectivity. Offline counts require an already opened handover.

**What would a pilot measure?** Record shortage prediction error against actual consumption, dispatch delays, rejected recommendations and unresolved count disagreements. No field results are claimed.
