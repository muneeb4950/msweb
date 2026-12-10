// BOQ calculator data. Every quantity factor and unit price lives here, so a rate change is a one-line edit.
//
// Quantities are scaled from a reference grey structure BOQ for a 5 Marla double-storey house:
// 2,250 sq ft covered area, 1,125 sq ft ground-floor footprint, 4-month grey structure.
// Package rates (grey structure / turnkey) come from rates.js, which `npm run check` keeps in line with
// /services/pricing/.
import { SCOPES } from './rates.js';

export const BOQ_PRICES_DATE = 'December 2026';

const REF_AREA = 2250; // sq ft, total covered area of the reference BOQ
const REF_FOOTPRINT = 1125; // sq ft, ground floor of the reference BOQ

// Covered area per floor = the full plot (width x depth). Mumty = stair room on the roof.
export const PLOTS = [
  { id: '3m', name: '3 Marla', w: 20, d: 34, mumty: 150 },
  { id: '5m', name: '5 Marla', w: 25, d: 45, mumty: 170 },
  { id: '7m', name: '7 Marla', w: 30, d: 52, mumty: 190 },
  { id: '10m', name: '10 Marla', w: 35, d: 65, mumty: 210 },
  { id: '1k', name: '1 Kanal', w: 50, d: 90, mumty: 250 },
  { id: '2k', name: '2 Kanal', w: 75, d: 120, mumty: 250 },
].map((p) => ({ ...p, floor: p.w * p.d, label: `${p.name} (${p.w}' x ${p.d}')` }));

export const STOREYS = [
  { id: 'single', name: 'Single storey', label: 'G (Single)', floors: 1, mumty: false },
  { id: 'double', name: 'Double storey', label: 'G + 1 (Double)', floors: 2, mumty: false },
  { id: 'double-mumty', name: 'Double storey + mumty', label: 'G + 1 (Double) + Mumty', floors: 2, mumty: true },
];

// Grades. Standard is the itemised BOQ at market rates. Economical and Premium scale every item rate by a
// fixed ratio, set so a 5 Marla double (2,250 sft, Standard Rs 6,541,725) comes to exactly Rs 2,700 and
// Rs 3,500 per sft. Using a ratio keeps Economical < Standard < Premium on every plot size.
const REF_STANDARD_TOTAL = 6541725;
export const GRADES = [
  { id: 'economical', name: 'Economical', ratio: (2700 * 2250) / REF_STANDARD_TOTAL, note: 'Basic grey structure specs' },
  { id: 'standard', name: 'Standard Grade', ratio: 1, note: 'Itemised in the BOQ above' },
  { id: 'premium', name: 'Premium', ratio: (3500 * 2250) / REF_STANDARD_TOTAL, note: 'Upgraded material specs' },
];

const scope = (id) => SCOPES.find((s) => s.id === id);

// Project types offered in the dropdown, mapped to the published rate card.
// rate: null means no published rate yet, so the finishing part is shown as "quote on request".
export const TYPES = [
  { id: 'grey', name: 'Grey structure', rate: scope('grey') },
  { id: 'turnkey', name: 'Turnkey', rate: scope('standard') },
  { id: 'semi', name: 'Semi furnished', rate: scope('premium') },
  { id: 'full', name: 'Full furnished', rate: null },
];

// basis: 'area' = per sq ft of covered area, 'footprint' = per sq ft of ground floor,
// 'fixed' = once per project, 'month' = per month of grey structure work, 'count' = computed below.
// round: quantity is rounded to the nearest multiple of this number.
export const GROUPS = [
  {
    code: 'A-1',
    name: 'Main Materials',
    items: [
      { name: 'Bricks', unit: 'No', basis: 'area', qty: 50000, round: 500, rate: 24 },
      { name: 'Cement', unit: 'Bag', basis: 'area', qty: 600, round: 10, rate: 1550 },
      { name: 'Steel Grade-60', unit: 'Ton', basis: 'area', qty: 4.0, round: 0.1, rate: 255000 },
      { name: 'Sand', unit: 'Cft', basis: 'area', qty: 3600, round: 50, rate: 85 },
      { name: 'Crush', unit: 'Cft', basis: 'area', qty: 2400, round: 50, rate: 145 },
    ],
  },
  {
    code: 'A-2',
    name: 'Other Materials & Services',
    items: [
      { name: 'UPVC Pipes & Fittings', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 27 },
      { name: 'PPRC Pipes & Fittings', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 32 },
      { name: 'Electric Pipes & Fittings', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 14 },
      { name: 'Switch & DB Boxes', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 17 },
      { name: 'Excavation & Earth Fill', unit: 'Cft', basis: 'footprint', qty: 4000, round: 50, rate: 30 },
      { name: 'Compacted Filling', unit: 'Cft', basis: 'footprint', qty: 1655, round: 5, rate: 75 },
      { name: 'Chemical / Bitumen', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 30 },
      { name: 'Chowkath 18 Gauge', unit: 'No', basis: 'area', qty: 11, round: 1, min: 4, rate: 8500 },
      { name: 'Main Gate', unit: 'Job', basis: 'fixed', qty: 1, rate: 150000 },
      { name: 'Water Bore & Pump', unit: 'Job', basis: 'fixed', qty: 1, rate: 250000 },
      { name: 'Anti-Termite', unit: 'Bottle', basis: 'footprint', qty: 8, round: 1, min: 2, rate: 2200 },
      { name: 'Electric Bills', unit: 'Month', basis: 'month', qty: 1, rate: 5000 },
      { name: 'Guard Salary', unit: 'Month', basis: 'month', qty: 1, rate: 30000 },
      { name: 'Miscellaneous', unit: 'Month', basis: 'month', qty: 1, rate: 50000 },
    ],
  },
  {
    code: 'A-3',
    name: 'Labour Cost',
    items: [
      { name: 'Labour Contractor', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 550 },
      { name: 'Electrician', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 30 },
      { name: 'Plumber', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 30 },
    ],
  },
];

// Grey structure duration in months, used for the monthly site costs. 2,250 sq ft gives 4 months.
export const greyMonths = (area) => Math.round(3 + area / REF_AREA);

const roundTo = (n, step) => {
  if (!step) return n;
  const r = Math.round(n / step) * step;
  return step < 1 ? Number(r.toFixed(2)) : r;
};

export function coveredArea(plotId, storeyId) {
  const plot = PLOTS.find((p) => p.id === plotId);
  const st = STOREYS.find((s) => s.id === storeyId);
  const floors = [{ name: 'Ground floor', area: plot.floor }];
  if (st.floors > 1) floors.push({ name: 'First floor', area: plot.floor });
  if (st.mumty) floors.push({ name: 'Mumty (roof stair room)', area: plot.mumty });
  const total = floors.reduce((s, f) => s + f.area, 0);
  return { plot, storey: st, floors, total, footprint: plot.floor };
}

export function buildBoq(plotId, storeyId, typeId) {
  const ca = coveredArea(plotId, storeyId);
  const months = greyMonths(ca.total);
  const groups = GROUPS.map((g) => {
    const items = g.items.map((it) => {
      let qty;
      if (it.basis === 'area') qty = (it.qty * ca.total) / REF_AREA;
      else if (it.basis === 'footprint') qty = (it.qty * ca.footprint) / REF_FOOTPRINT;
      else if (it.basis === 'month') qty = months;
      else qty = it.qty;
      qty = roundTo(qty, it.round);
      if (it.min) qty = Math.max(it.min, qty);
      return { ...it, qty, amount: Math.round(qty * it.rate) };
    });
    return { ...g, items, total: items.reduce((s, i) => s + i.amount, 0) };
  });
  const grey = groups.reduce((s, g) => s + g.total, 0);

  const type = TYPES.find((t) => t.id === typeId);
  return { ...ca, months, groups, grey, type };
}

export const FULL_FURNISHED_COVERS =
  'Turnkey finishing plus the furniture, fittings and appliances you choose.';

export const RATE_MIN = 500;
export const RATE_MAX = 50000;

// The item that absorbs rounding when rates are scaled, so every row keeps qty x rate = amount and the
// BOQ hits its target exactly. It is a 1-job lump sum, so its rate equals its amount.
const ADJUST_ITEM = 'Water Bore & Pump';

// Scales every item rate so the groups add up to `target`. Quantities never change.
function scaleGroups(groups, target) {
  const base = groups.reduce((s, g) => s + g.total, 0);
  const factor = target / base;
  const out = groups.map((g) => ({
    ...g,
    items: g.items.map((it) => {
      const r = factor === 1 ? it.rate : Math.max(1, Math.round(it.rate * factor));
      return { ...it, rate: r, amount: Math.round(it.qty * r) };
    }),
  }));
  const sum = out.reduce((s, g) => s + g.items.reduce((t, i) => t + i.amount, 0), 0);
  if (sum !== target) {
    const adj = out.flatMap((g) => g.items).find((i) => i.name === ADJUST_ITEM);
    adj.amount += target - sum;
    adj.rate = adj.amount; // qty is 1 job
  }
  out.forEach((g) => { g.total = g.items.reduce((s, i) => s + i.amount, 0); });
  return out;
}

// Finishing added on top of the grey structure when no rate per sq ft is typed: the gap between the
// published package rate and the published grey structure rate, per sq ft of covered area.
function finishingFor(boq) {
  if (boq.type.id === 'grey') return null;
  if (!boq.type.rate) return { quote: true, amount: 0, covers: FULL_FURNISHED_COVERS };
  return { amount: boq.total * (boq.type.rate.min - scope('grey').min), covers: boq.type.rate.covers };
}

// Prices the BOQ.
// - No rate typed: priced by grade. Standard = market unit rates (the itemised BOQ). Economical and
//   Premium scale every rate by the grade ratio.
// - Rate typed (Rs per sq ft): it overrides the grade. Item rates scale so the BOQ adds up to area x rate;
//   for turnkey and semi furnished the total is split in the same proportion as the published rates.
// Returns { ok: false, error } when a typed rate cannot be used.
export function priceBoq(boq, gradeId, rateInput = '') {
  const grade = GRADES.find((g) => g.id === gradeId) || GRADES[1];
  const typed = String(rateInput).trim();

  if (typed === '') {
    const groups = scaleGroups(boq.groups, Math.round(boq.grey * grade.ratio));
    const grey = groups.reduce((s, g) => s + g.total, 0);
    const finishing = finishingFor(boq);
    const total = grey + (finishing ? finishing.amount : 0);
    return { ok: true, mode: 'grade', grade, gradeLabel: grade.name, groups, grey, finishing, total, perSft: total / boq.total };
  }

  const rate = Number(typed);
  if (!Number.isFinite(rate) || rate < RATE_MIN || rate > RATE_MAX) {
    return { ok: false, error: `Enter a rate between Rs ${RATE_MIN.toLocaleString('en-US')} and Rs ${RATE_MAX.toLocaleString('en-US')} per sq ft, or leave it empty to use the grade.` };
  }
  const total = Math.round(boq.total * rate);
  let greyTarget;
  let finishing = null;
  if (boq.type.id === 'grey') {
    greyTarget = total;
  } else if (boq.type.rate) {
    greyTarget = Math.round(total * (scope('grey').min / boq.type.rate.min));
  } else {
    greyTarget = boq.grey; // full furnished: grey structure at market rates, the rest is finishing
    if (total <= boq.grey) {
      const min = Math.ceil(boq.grey / boq.total / 100) * 100;
      return { ok: false, error: `Full furnished needs a rate above the grey structure cost. Enter at least Rs ${min.toLocaleString('en-US')} per sq ft.` };
    }
  }
  const groups = scaleGroups(boq.groups, greyTarget);
  const grey = groups.reduce((s, g) => s + g.total, 0);
  if (boq.type.id !== 'grey') {
    finishing = { amount: total - grey, covers: boq.type.rate ? boq.type.rate.covers : FULL_FURNISHED_COVERS };
  }
  return { ok: true, mode: 'rate', grade, gradeLabel: 'Custom rate', rate, groups, grey, finishing, total, perSft: rate };
}

// Package comparison: the same plot, storeys and type at each grade.
export function compareGrades(boq) {
  const finishing = finishingFor(boq);
  const extra = finishing ? finishing.amount : 0;
  return GRADES.map((g) => {
    const total = Math.round(boq.grey * g.ratio) + extra;
    return { ...g, total, perSft: total / boq.total };
  });
}

// Units offered in the editable BOQ rows (a dropdown, so units stay consistent).
export const UNITS = ['No', 'Bag', 'Ton', 'Kg', 'Cft', 'Sft', 'Rft', 'Cum', 'Sqm', 'Bottle', 'Job', 'Month', 'Day'];

// Row groups in the editable BOQ. B is finishing: empty for grey structure, ready for tiles, paint and so on.
export const ROW_GROUPS = [
  { code: 'A-1', name: 'Main Materials' },
  { code: 'A-2', name: 'Other Materials & Services' },
  { code: 'A-3', name: 'Labour Cost' },
  { code: 'B', name: 'Finishing' },
];

// Flattens a priced BOQ into editable rows: { id, group, name, unit, qty, rate, custom }.
// prices: the visitor's own item prices { [item name]: rate }. They replace the calculated rate and
// are marked custom, so they survive changes to plot, storeys, type and grade.
export function rowsFromPriced(priced, prices = {}) {
  let id = 0;
  const rows = [];
  priced.groups.forEach((g) => g.items.forEach((it) => {
    const own = prices[it.name];
    rows.push({ id: ++id, key: it.name, group: g.code, name: it.name, unit: it.unit, qty: String(it.qty),
      rate: String(own ?? it.rate), baseRate: it.rate, custom: own !== undefined });
  }));
  if (priced.finishing && !priced.finishing.quote) {
    const name = 'Finishing package (tiles, paint, woodwork, fittings)';
    const own = prices[name];
    rows.push({ id: ++id, key: name, group: 'B', name, unit: 'Job', qty: '1', rate: String(own ?? priced.finishing.amount),
      baseRate: priced.finishing.amount, custom: own !== undefined });
  }
  return rows;
}

export const num = (v) => {
  const n = Number(v);
  return v === '' || !Number.isFinite(n) || n < 0 ? null : n;
};
export const rowAmount = (r) => {
  const q = num(r.qty), t = num(r.rate);
  return q === null || t === null ? 0 : Math.round(q * t);
};

export const SPECS = [
  ['Cement', 'Maple Leaf Ordinary Portland Cement'],
  ['Steel', 'Mughal Supreme Grade 60, sized to the structural drawings'],
  ['Bricks', 'Semi special bricks'],
  ['Sand', 'Chenab and Ravi sand, not mixed'],
  ['Crush', 'Sargodha plant crush'],
  ['Pipes', 'Popular PN20 pipes'],
];

export const EXCLUSIONS = [
  'Architectural and structural drawings, society map approval and fees',
  'Electricity, gas and water connection fees',
  'Boundary wall, unless listed in your written quote',
  'Furniture, appliances and air conditioners, unless the package names them',
  'Price changes in steel, cement or bricks after the rates date',
];
