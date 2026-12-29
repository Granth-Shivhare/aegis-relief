# What would an NGO pay for?

The product hypothesis is that a sponsor will pay to see exactly how much of a funded order remains unconfirmed and who still needs to review it. Whether buyers need a standalone tool is open.

## Existing workflows

| Reference | What the source documents | Question for the pilot |
|---|---|---|
| [Sahana Eden legacy archive](https://sahanafoundation.org/products/eden/) | Inventory transactions for sending and receiving supplies | Would a receipt check be more useful inside existing inventory software? |
| [KoboToolbox](https://support.kobotoolbox.org/welcome.html) | Offline web and mobile forms | Would two forms and a spreadsheet already meet the need? |
| [British Red Cross logistics manual](https://www.logistics-manual.redcross.org.uk/manual/warehousing/managing-a-warehouse/) | Staff check incoming goods and raise claims about discrepancies | Could our review queue use the existing register as its independent source? |
| [Logistics Cluster](https://log.logcluster.org/en/standard-documentation) | Sender, transporter and receiver cross-check the waybill | Where does the unresolved quantity go after a mismatch? |
| [Goonj Rahat](https://goonj.org/rahat/) | A network mobilises relief supplies for changing needs | Which local partner should record a receipt? |
| [Ketto](https://customerhappiness.ketto.org/portal/en/kb/articles/how-can-i-get-an-update-regarding-the-fundraiser-i-supported-6-8-2021) | Campaigners post updates for supporters | Would item counts improve an update? |
| [Milaap](https://crowdfunding.milaap.org/community-1/) | Community fundraising for local needs | How should one contribution link to multiple shipments? |
| [Give.do](https://give.do/blog/impact-of-donations-what-happens-after-you-donate/) | Verified NGOs and donor updates | Which pending cases would a sponsor want to see? |

These are documented examples, not a comprehensive comparison. A spreadsheet or existing system could implement similar checks. The prototype combines separate submissions, a server-enforced limit, a review hold and an outstanding quantity on the original funded order.

## Monthly planning scenario in rupees

These are team planning assumptions, not quotations, customer commitments or reported revenue. Core recording and verification would stay free. Test ₹1,499 for multi-site NGO administration and ₹4,999 for sponsor reporting and training. No paywall or billing plan is active.

| Item | Assumption | Monthly amount |
|---|---|---:|
| Web service, storage and backups | Pilot allowance | ₹3,000 |
| Messages and support tools | Pilot allowance | ₹1,000 |
| Support and independent review | 40 hours at ₹300 | ₹12,000 |
| Training and onboarding | 10 hours at ₹300 | ₹3,000 |
| Total operating allowance | Before salaries, taxes, travel, legal and payment fees | ₹19,000 |

For context [Render’s web hosting example](https://render.com/hosting/web-apps) prices web compute separately from database and storage. The allowance is illustrative. Verify actual MongoDB, image retention and support costs before quoting.

Four sponsor subscriptions at ₹4,999 would cover the listed allowance by ₹996 if those costs stay fixed. Two would leave a ₹9,002 gap. Twenty NGO plans and five sponsor plans would yield ₹54,975 gross per month before additional costs. These scenarios are arithmetic, not forecasts. Interview the person who controls the budget, test a sample export and request a time-limited pilot before making a revenue claim.
