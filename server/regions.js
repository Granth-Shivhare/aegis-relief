import { randomUUID } from 'node:crypto';
import { inventory, plan } from './operations.js';

export function installRegions({ app, store, auth, log, changed, fail, limit }) {
  const get = id => store.get('regions', id) ?? fail(404, 'Unknown exercise.');
  app.get('/api/regions', (_req, res) => {
    res.json(store.db.regions.map(({id, city, hazard, state, camps}) => ({id, city, hazard, state, count:camps.length})));
  });
  app.get('/api/regions/:id', (req,res) => {
    const region = get(req.params.id);
    const needs = store.db.needs.filter(n => n.campaignId === region.id);
    const shipments = store.db.shipments.filter(s => needs.some(n => n.id === s.needId));
    const team = store.db.users.filter(u => u.demo && u.region === region.id)
      .map(({role,name,email,id}) => ({role,name,email,id}));
    const completed = region.moves.filter(m => ['received','loss_recorded'].includes(m.status));
    const totals = {
      raised: needs.reduce((n,r) => n+r.raised,0), spent:needs.reduce((n,r)=>n+r.spent,0),
      flagged:shipments.filter(s => s.status==='flagged').length,
      verified:shipments.filter(s => s.status==='verified').length,
      transferred:completed.reduce((n,m) => n+(m.received??m.qty),0),
      lost:completed.reduce((n,m)=>n+(m.lost??0),0),
    };
    const samples = needs.filter(n=>n.sampleCamp).map(n=>({ place:n.place, code:n.code }));
    res.json({...region, team, totals, samples, inventory: inventory(region), proposals: plan(region)});
  });
  app.post('/api/regions/:id/moves', auth('ngo','admin','volunteer'), limit('move',120), (req,res) => {
    const region = structuredClone(get(req.params.id));
    const {action,from,to,qty,id,volunteerId} = req.body;
    const user = req.user;
    if (user.region && user.region !== region.id) fail(403, 'Use your own regional desk.');
    if (user.role === 'volunteer' && action !== 'pickup') fail(403,'NGO approval required.');
    let move;
    if (action === 'reserve') {
      const camps = inventory(region);
      const src = camps.find(c=>c.id===from), dst = camps.find(c=>c.id===to);
      const volunteer = store.get('users',volunteerId);
      if (!src || !dst || from === to || !Number.isSafeInteger(qty) || qty < 1) fail(400,'Invalid transfer.');
      if (!volunteer?.demo || volunteer.role !== 'volunteer' || volunteer.region !== region.id) fail(400,'Choose a local volunteer.');
      if (qty > src.surplus || qty > dst.short) fail(409,'The stock position changed. Refresh before reserving.');
      move = {id:randomUUID(),from,to,qty,volunteerId,status:'reserved',createdAt:Date.now()};
      region.moves.unshift(move);
    } else {
      move = region.moves.find(m=>m.id===id) ?? fail(404,'Transfer not found.');
      if (action === 'pickup') {
        if (move.volunteerId !== user.id) fail(403,'Only the assigned volunteer can pick up.');
        if (move.status !== 'reserved') fail(409,'No longer reserved.');
        move.status='moving';
      } else if (action === 'cancel' && move.status === 'reserved') move.status='cancelled';
      else if (action === 'return' && move.status === 'moving') move.status='returned';
      else if (action === 'record_loss' && move.status === 'moving') {
        const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
        if (!Number.isSafeInteger(qty) || qty<0 || qty>=move.qty || !reason || reason.length>200)
          fail(400,'Enter the actual receipt below the dispatched count and a loss reason (1–200 characters).');
        region.camps.find(c=>c.id===move.from).stock -= move.qty;
        region.camps.find(c=>c.id===move.to).stock += qty;
        Object.assign(move,{status:'loss_recorded',received:qty,lost:move.qty-qty,reason,reviewer:user.name});
      }
      else if (action === 'receive' && move.status === 'moving') {
        if (qty !== move.qty) fail(409,'Count mismatch. Resolve the difference before confirming receipt.');
        region.camps.find(c=>c.id===move.from).stock -= qty;
        region.camps.find(c=>c.id===move.to).stock += qty;
        move.status='received';
      } else fail(409, 'Action no longer available.');
    }
    move.updatedAt=Date.now();
    store.put('regions',region);
    log('TRANSFER_' + move.status.toUpperCase(), { region: region.city, transfer:move.id, from:move.from,to:move.to,qty:move.qty,
      ...(move.status==='loss_recorded'?{received:move.received,lost:move.lost,reason:move.reason,by:move.reviewer}:{}) });
    changed(region.city + ' transfer ' + move.status);
    res.json(move);
  });
}
