import { useState } from 'react';
import { Page, rupees, useApp } from '../components/ui.jsx';
import { useT } from '../i18n.js';

export default function Planner() {
  const t = useT();
  const { config } = useApp();
  const [people, setPeople] = useState(500);
  const [days, setDays] = useState(7);
  const c = config?.categories;
  const households = Math.ceil(people / 5);
  const rows = [
    ['Water', `${(people * days * 15).toLocaleString('en-IN')} litres`, 'At least 15 litres per person per day', c && people * days * 15 * c.water.unitCost],
    ['Food energy', `${(people * days * 2100).toLocaleString('en-IN')} kcal`, '2,100 kcal per person per day', c && Math.ceil((households * days) / 7) * c.food.unitCost],
    ['Shelter space', `${Math.ceil(people * 3.5).toLocaleString('en-IN')} m²`, '3.5 m² covered space per person', c && households * c.shelter.unitCost],
    ['Toilets', Math.ceil(people / 20).toLocaleString('en-IN'), 'No more than 20 people per toilet', null],
    ['Soap', `${((people * 250 * Math.ceil(days / 30)) / 1000).toLocaleString('en-IN')} kg`, '250 g per person per month', c && households * c.hygiene.unitCost],
  ];
  const total = rows.reduce((a, r) => a + (r[3] || 0), 0);
  return (
    <Page title={t('Planner')} intro={t('Estimate what a camp needs, using planning figures from the Sphere humanitarian standards. Adjust for local conditions.')}>
      <div className="card grid max-w-xl gap-4 sm:grid-cols-2">
        <label className="field">{t('People affected')}<input className="input" type="number" min="1" value={people} onChange={(e) => setPeople(Math.max(0, +e.target.value))} /></label>
        <label className="field">{t('Days to cover')}<input className="input" type="number" min="1" value={days} onChange={(e) => setDays(Math.max(0, +e.target.value))} /></label>
      </div>
      <div className="card mt-4 overflow-x-auto !p-0">
        <table className="w-full min-w-[34rem] text-left">
          <thead className="bg-tint"><tr>{['Item', 'Quantity', 'Basis', 'Rough cost'].map((h) => <th key={h} className="p-3">{t(h)}</th>)}</tr></thead>
          <tbody>{rows.map(([item, qty, basis, cost]) => <tr key={item} className="border-t border-line"><th className="p-3">{item}</th><td className="p-3 tabular-nums">{qty}</td><td className="p-3 text-muted">{basis}</td><td className="p-3 tabular-nums">{cost ? rupees(cost) : ''}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-3 text-lg">{t('Rough total:')} <strong>{rupees(total)}</strong></p>
      <p className="text-sm text-muted">{t('Costs are placeholders: households of five, one ration kit per household per week, one tarpaulin set and one hygiene kit per household. Replace them with supplier quotes.')}</p>
    </Page>
  );
}
