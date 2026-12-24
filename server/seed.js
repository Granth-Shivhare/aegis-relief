import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { CATEGORIES } from './logic.js';

export const DEMO_PASSWORD = 'demo1234';

/** Sample data, used only in demo mode on an empty database. */
export function seedDemo({ store, addNeed, donate, log }) {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const user = (role, name) => store.put('users', {
    id: randomUUID(), role, name, email: `${role}@demo.in`, passHash: hash, approved: true, demo: true,
  });
  ['admin', 'ngo', 'donor', 'supplier', 'volunteer'].forEach((r, i) =>
    user(r, ['Demo Admin', 'NorthEast Relief Trust (demo)', 'Demo Donor', 'Demo Supplies Co.', 'Demo Volunteer'][i]));

  const camp = (id, name, place, lat, lng) => store.put('campaigns', { id, name, place, lat, lng });
  camp('assam', 'Assam flood relief (sample)', 'Kamrup, Assam', 26.14, 91.73);
  camp('chamoli', 'Uttarakhand landslide relief (sample)', 'Chamoli, Uttarakhand', 30.4, 79.33);
  camp('puri', 'Odisha cyclone recovery (sample)', 'Puri, Odisha', 19.81, 85.83);

  const rows = [
    ['assam', 'water', 2000, 320, 4, ['children', 'elderly'], 26.152, 91.741, 'Hajo block, Kamrup', 'Handpumps are under water.', 30],
    ['assam', 'food', 150, 610, 3, ['children'], 26.118, 91.702, 'Relief camp, North Guwahati', 'Dry rations for the camp.', 20],
    ['chamoli', 'shelter', 60, 240, 3, ['elderly', 'injured'], 30.412, 79.338, 'Above Gopeshwar road', 'Houses cracked; families outdoors.', 14],
    ['chamoli', 'medicine', 12, 90, 4, ['pregnant', 'injured'], 30.395, 79.321, 'Village health sub-centre', 'Dressings and ORS running out.', 8],
    ['puri', 'hygiene', 200, 450, 2, [], 19.806, 85.842, 'Coastal ward, Puri', 'Hygiene kits after the cyclone.', 40],
    ['puri', 'clothing', 120, 120, 1, ['children'], 19.821, 85.819, 'School shelter, Puri', 'Clothes lost in flooding.', 26],
  ];
  for (const [campaignId, category, quantity, people, severity, vulnerable, lat, lng, place, description, hoursAgo] of rows) {
    const n = addNeed({ campaignId, category, quantity, people, severity, vulnerable, lat, lng, place, description }, 'web');
    Object.assign(n, { createdAt: Date.now() - hoursAgo * 3.6e6, verified: true, unitCost: CATEGORIES[category].unitCost });
    store.put('needs', n);
    log('NEED_VERIFIED', { need: n.id, by: 'NorthEast Relief Trust (demo)' });
  }
  addNeed({ campaignId: 'assam', category: 'food', quantity: 40, people: 160, severity: 3, vulnerable: ['elderly'], lat: 26.171, lng: 91.766, place: 'Embankment settlement, Sualkuchi', description: 'No cooked food since yesterday.' }, 'web');
  donate({ amount: 40000, name: 'Demo Donor', donorId: store.db.users[2].id, campaignId: 'assam', mode: 'demo' });
  donate({ amount: 25000, name: 'Anonymous', campaignId: 'chamoli', mode: 'demo' });
}
