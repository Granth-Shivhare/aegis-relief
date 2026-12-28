import { motion } from 'framer-motion';
import { ago, rupees, useApp } from './ui.jsx';
import { useT } from '../i18n.js';

const TITLES = {
  NEED_REPORTED: 'Need reported', NEED_VERIFIED: 'Need verified', NEED_REJECTED: 'Report rejected', DONATION: 'Donation received',
  MATCHED: 'Money matched to a need', GOODS_PLEDGED: 'Goods pledged', SHIPMENT_CREATED: 'Supplies ordered', DISPATCHED: 'Dispatched',
  PICKED_UP: 'Picked up by volunteer', DELIVERY_VERIFIED: 'Delivery verified', DELIVERY_FLAGGED: 'Delivery flagged for review',
  COUNT_SAVED: 'Handover count saved', HANDOVER_RESET: 'Handover restarted', STOCK_READY: 'Remaining stock ready',
  REVIEW_APPROVED: 'Flag cleared by NGO', REVIEW_REJECTED: 'Delivery sent back', ACCOUNT_APPROVED: 'Organisation approved', ANCHORED: 'Anchored on-chain',
};

function detail(e, categories) {
  const d = e.data;
  if (e.type.startsWith('TRANSFER_')) return d.region+' · '+d.qty+' kits';
  if (e.type === 'DONATION') return rupees(d.amount);
  if (e.type === 'MATCHED') return rupees(d.amount);
  if (e.type === 'NEED_REPORTED') return `${categories?.[d.category]?.label}, ${d.people} people, via ${d.source}`;
  if (e.type === 'DELIVERY_VERIFIED') return `${d.shipment}, ${d.distance} m from drop point`;
  if (e.type === 'DELIVERY_FLAGGED') return d.problems.join('. ');
  if (e.type === 'REVIEW_APPROVED' && d.accepted != null) return `${d.shipment}: ${d.accepted} confirmed, ${d.remaining} open. ${d.note}`;
  if (e.type === 'REVIEW_APPROVED' || e.type === 'REVIEW_REJECTED') return `${d.shipment}: ${d.note}`;
  return d.shipment || d.by || d.donor || d.name || '';
}

export default function Chain({ entries, brokenAt }) {
  const { config } = useApp();
  const t = useT();
  return (
    <ol className="chain">
      {entries.map((e, i) => {
        const broken = brokenAt != null && e.index >= brokenAt;
        return (
          <motion.li
            key={e.index}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.3, delay: Math.min(i * 0.06, 0.3) }}
            className={`card card-hover !p-4 ${broken ? '!border-critical' : ''}`}
          >
            <div className="flex flex-wrap justify-between gap-x-3">
              <strong className="flex items-center gap-2">
                <span className={`pulse-dot ${broken ? 'text-critical pulse-critical' : 'text-low'}`} aria-hidden />
                {t(TITLES[e.type] ?? e.type.replaceAll('_',' ').toLowerCase())}
              </strong>
              <span className="text-sm text-muted">#{e.index}, {ago(e.ts)}</span>
            </div>
            <p className="break-words text-muted">{detail(e, config?.categories)}</p>
            <p className={`mt-1 truncate font-mono text-xs ${broken ? 'text-critical' : 'text-muted'}`} title={e.hash}>
              {broken ? 'Does not match: ' : ''}{e.hash.slice(0, 24)}…
            </p>
          </motion.li>
        );
      })}
    </ol>
  );
}
