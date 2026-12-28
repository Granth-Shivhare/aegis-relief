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

// All places are training scenarios. No named person or organization is a partner.
const sites = [
  ['Bhopal','Madhya Pradesh','Flood',23.25,77.41], ['Indore','Madhya Pradesh','Heatwave',22.72,75.86],
  ['Gwalior','Madhya Pradesh','Flood',26.22,78.18], ['Jabalpur','Madhya Pradesh','Storm',23.18,79.95],
  ['Patna','Bihar','Flood',25.61,85.14], ['Chennai','Tamil Nadu','Cyclone',13.08,80.27],
  ['Kochi','Kerala','Flood',9.97,76.27], ['Wayanad','Kerala','Landslide',11.61,76.08],
  ['Kutch','Gujarat','Earthquake',23.25,69.67], ['Jaipur','Rajasthan','Heatwave',26.91,75.79],
  ['Dehradun','Uttarakhand','Flash flood',30.32,78.03], ['Shimla','Himachal Pradesh','Landslide',31.1,77.17],
  ['Dibrugarh','Assam','Flood',27.47,94.91], ['Kolkata','West Bengal','Cyclone',22.57,88.36],
  ['Visakhapatnam','Andhra Pradesh','Cyclone',17.69,83.22], ['Nashik','Maharashtra','Drought',20,73.79],
  ['Ranchi','Jharkhand','Storm',23.34,85.31], ['Srinagar','Jammu and Kashmir','Snowstorm',34.08,74.8],
];
const leads = ['Asha','Kabir','Tara','Arun','Riya','Anil','Veena','Diya','Rahul','Neel','Sara','Amit','Ira','Mohan','Rani','Hari','Ishaan','Naina'];
export function seedRegions({store, addNeed, donate, log}) {
  const hash = store.db.users.find(u => u.demo && u.role === 'volunteer')?.passHash;
  if (!hash) return;
  function member(role, id, name, region) {
    const email = role + '-' + id + '@demo.in';
    return store.db.users.find(u => u.email === email) ?? store.put('users', {
      id: randomUUID(), email, name, role, region, approved: true, demo: true, passHash: hash,
    });
  }
  sites.forEach(([city, state, hazard, lat, lng], i) => {
    const id = city.toLowerCase();
    if (store.get('regions', id)) return;
    store.put('campaigns', { id, name: city + ' ' + hazard.toLowerCase() + ' (sample)', place: state, lat, lng });
    const ngo = member('ngo', id, city + ' Aid Desk', id);
    const sponsor = member('donor', id, city + ' CSR Circle', id);
    member('supplier', id, city + ' Supply Hub', id);
    member('volunteer', id, leads[i] + ' · ' + city, id);
    member('volunteer', id + '-2', leads[(i + 7) % sites.length] + ' · ' + city, id);
    const camps = ['Central depot', 'School camp', 'Community hall'].map((name, j) => {
      const point = { lat: lat + [0,.035,-.025][j], lng: lng + [0,-.025,.042][j] };
      const category = [['water','shelter','hygiene'],['medicine','clothing','water'],['hygiene','medicine','shelter']][i%3][j];
      const quantity = (category === 'water' ? 800 : 12) + (i+j)*3;
      const need = addNeed({ campaignId:id, category, quantity, people: 80 + i*8 + j*15, ...point,
        severity: j === 1 ? 4 : 3, vulnerable: j ? ['children','elderly'] : [],
        name: name + ' coordinator', place: city + ' · ' + name,
        description: 'Training exercise · ' + hazard + ' response in ' + state + '. No active emergency.' }, 'demo');
      Object.assign(need, { verified:true, createdAt:Date.now() - (i+j+1)*3600000, sampleCamp:true });
      store.put('needs',need);
      log('NEED_VERIFIED',{need:need.id, by:ngo.name});
      if (!j) donate({ amount: Math.floor(quantity / 2) * need.unitCost, name:sponsor.name, donorId:sponsor.id, needId:need.id, campaignId:id, mode:'demo' });
      return { id:String(j), name, ...point, needId:need.id, stock:[180-i*3,90+i*2,100-i][j],
        target:[100,150,120][j], daily:[30,50,40][j] + (i%4)*8 };
    });
    store.put('regions',{id, city, state, hazard, camps, moves:[]});
  });
}
