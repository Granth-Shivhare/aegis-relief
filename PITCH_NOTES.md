# SKYVEX ’27 presentation guide

**Digital Trust, Finance & Governance**
How can NGOs verify how much aid a camp received when its count differs from the volunteer’s?

## One-minute demo

1. Open /walkthrough. Ten food kits cost ₹5,000. The volunteer reports eight and the camp reports seven. Would you close the request?
2. Point out the seven agreed units, one disputed kit and two missing kits. Move either slider to demonstrate that agreement on eight still leaves two due.
3. Reset the example. Accept only seven. Three remain open and the donor has spent ₹5,000. The simulation uses the same count calculation as the server.
4. Show the actual NGO review and donor receipt on slide 4. Explain that the server blocks automatic completion even if all four evidence checks pass.
5. For a live handover, follow the README. The online base demo may still show the original workflow. Use the local build for two-sided counts.

## Likely objections, in priority order

**Originality.** A waybill already records discrepancies. Our contribution is to keep a disputed quantity open, collect separate counts across a network interruption and show a donor only the quantity confirmed after review.

**Trust.** A private report code establishes access, not identity. A photo or GPS reading can be wrong. Collusion remains possible. The NGO can request a new attempt, and a field supervisor should spot-check deliveries.

**Feasibility.** The automated suite checks full and partial deliveries, replay handling and the 500 m threshold. The separate Chrome test disconnects two browser sessions and verifies the donor view. These exercises use synthetic records.

**Adoption.** Interview an NGO coordinator about their latest disputed receipt. Ask how they identify shortages, who authorizes a correction and what information a sponsor actually needs. The proposed sponsor licence has no confirmed buyers.

## Pilot protocol

Recruit five volunteers. Each tries two comparable sets of ten fictional handovers. Alternate the starting method between chat plus spreadsheet and ReliefChain. For each set use four full deliveries, two matching short counts, two conflicting counts, one duplicate upload and one location anomaly. Include a connectivity interruption in both sets. Never use real beneficiary data.

Record participant alias, method, case, expected credit, actual credit, false closure, extra units counted and elapsed seconds. Compare raw error counts and median seconds per decision. Report failures and sample size. These are proposed measures only.

## Second demonstration

Open /operations. Change the depot stock and block the school road. Compare the projected shortage with the open-road case. Explain that an estimate of ₹40,000 represents 80 kits at ₹500 each before transport, not measured savings. Under Team & transfers, reserve 60 kits and switch to the assigned volunteer for pickup. Show how a receipt for 58 leaves the transfer unresolved. Confirm 60 only after a recount. Open the sponsor report and export the CSV.

## Finale

Check the assigned problem and rules before coding. A possible extension is to support partial receipts between two organizations, including separate receiving staff and an escalation path if a truck cannot return. The current inter-camp workflow supports exact receipt, physical return or a documented confirmed loss. A short receipt pending investigation still needs a separate workflow. The donation workflow already supports partial deliveries.

[Event listing](https://unstop.com/hackathons/skyvex26-technocrats-institute-of-technology-1839159) · [Kerala coordination minutes, page 3](https://sphereindiablog.files.wordpress.com/2018/12/25_08_2018-alappuzha-iag-meeting_minutes1.pdf#page=3) · [Logistics Cluster waybill guidance](https://log.logcluster.org/en/standard-documentation)
