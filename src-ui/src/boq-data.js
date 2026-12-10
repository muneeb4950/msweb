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

// Covered area per floor = about 90% of plot area (1 Marla = 225 sq ft). Mumty = stair room on the roof.
export const PLOTS = [
  { id: '3m', name: '3 Marla', floor: 610, mumty: 150 },
  { id: '5m', name: '5 Marla', floor: 1015, mumty: 170 },
  { id: '7m', name: '7 Marla', floor: 1420, mumty: 190 },
  { id: '10m', name: '10 Marla', floor: 2025, mumty: 210 },
  { id: '1k', name: '1 Kanal', floor: 4050, mumty: 250 },
  { id: '2k', name: '2 Kanal', floor: 8100, mumty: 250 },
];

export const STOREYS = [
  { id: 'single', name: 'Single storey', floors: 1, mumty: false },
  { id: 'double', name: 'Double storey', floors: 2, mumty: false },
  { id: 'double-mumty', name: 'Double storey + mumty', floors: 2, mumty: true },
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
    name: 'Main materials',
    items: [
      { name: 'Bricks', unit: 'No', basis: 'area', qty: 50000, round: 500, rate: 24 },
      { name: 'Cement', unit: 'Bag', basis: 'area', qty: 600, round: 10, rate: 1550 },
      { name: 'Steel Grade 60', unit: 'Ton', basis: 'area', qty: 4.0, round: 0.1, rate: 255000 },
      { name: 'Sand', unit: 'Cft', basis: 'area', qty: 3600, round: 50, rate: 85 },
      { name: 'Crush', unit: 'Cft', basis: 'area', qty: 2400, round: 50, rate: 145 },
    ],
  },
  {
    code: 'A-2',
    name: 'Other materials and services',
    items: [
      { name: 'UPVC pipes and fittings', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 27 },
      { name: 'PPRC pipes and fittings', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 32 },
      { name: 'Electric pipes and fittings', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 14 },
      { name: 'Switch and DB boxes', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 17 },
      { name: 'Excavation and earth fill', unit: 'Cft', basis: 'footprint', qty: 4000, round: 50, rate: 30 },
      { name: 'Compacted filling', unit: 'Cft', basis: 'footprint', qty: 1655, round: 5, rate: 75 },
      { name: 'Chemical / bitumen waterproofing', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 30 },
      { name: 'Door frames (chowkath), 18 gauge', unit: 'No', basis: 'area', qty: 11, round: 1, min: 4, rate: 8500 },
      { name: 'Main gate', unit: 'Job', basis: 'fixed', qty: 1, rate: 150000 },
      { name: 'Water bore and pump', unit: 'Job', basis: 'fixed', qty: 1, rate: 250000 },
      { name: 'Anti-termite treatment', unit: 'Bottle', basis: 'footprint', qty: 8, round: 1, min: 2, rate: 2200 },
      { name: 'Site electricity bills', unit: 'Month', basis: 'month', qty: 1, rate: 5000 },
      { name: 'Guard salary', unit: 'Month', basis: 'month', qty: 1, rate: 30000 },
      { name: 'Miscellaneous site expenses', unit: 'Month', basis: 'month', qty: 1, rate: 50000 },
    ],
  },
  {
    code: 'A-3',
    name: 'Labour',
    items: [
      { name: 'Labour contractor', unit: 'Sft', basis: 'area', qty: REF_AREA, round: 1, rate: 550 },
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

// Rate the visitor sees pre-filled for each type: the bottom of the published range, or '' if none.
export const defaultRate = (typeId) => {
  const t = TYPES.find((x) => x.id === typeId);
  return t.rate ? t.rate.min : '';
};

export const RATE_MIN = 500;
export const RATE_MAX = 50000;

// The item that absorbs rounding so that every row keeps qty x rate = amount and the BOQ
// adds up to exactly area x entered rate. It is a 1-job lump sum, so its rate equals its amount.
const ADJUST_ITEM = 'Water bore and pump';

// Prices the BOQ at the visitor's rate (PKR per sq ft of covered area).
// Quantities never change. Item rates scale so the grey structure part hits its target, and for
// turnkey and semi furnished the target is split in the same proportion as the published rates.
// Returns { ok: false, error } when the rate cannot be used.
export function priceBoq(boq, rateInput) {
  const rate = Number(rateInput);
  if (rateInput === '' || !Number.isFinite(rate) || rate < RATE_MIN || rate > RATE_MAX) {
    return { ok: false, error: `Enter a rate between Rs ${RATE_MIN.toLocaleString('en-US')} and Rs ${RATE_MAX.toLocaleString('en-US')} per sq ft.` };
  }
  const total = Math.round(boq.total * rate);
  const greyScope = scope('grey');
  let greyTarget;
  let covers = null;
  if (boq.type.id === 'grey') {
    greyTarget = total;
  } else if (boq.type.rate) {
    greyTarget = Math.round(total * (greyScope.min / boq.type.rate.min));
    covers = boq.type.rate.covers;
  } else {
    // full furnished: no published rate, so the grey structure stays at market prices
    greyTarget = boq.grey;
    covers = FULL_FURNISHED_COVERS;
    if (total <= boq.grey) {
      const min = Math.ceil(boq.grey / boq.total / 100) * 100;
      return { ok: false, error: `Full furnished needs a rate above the grey structure cost. Enter at least Rs ${min.toLocaleString('en-US')} per sq ft.` };
    }
  }

  const factor = greyTarget / boq.grey;
  const groups = boq.groups.map((g) => ({
    ...g,
    items: g.items.map((it) => {
      const r = Math.max(1, Math.round(it.rate * factor));
      return { ...it, rate: r, amount: Math.round(it.qty * r) };
    }),
  }));
  // put the rounding difference on the lump-sum item
  const sum = groups.reduce((s, g) => s + g.items.reduce((t, i) => t + i.amount, 0), 0);
  const adj = groups.flatMap((g) => g.items).find((i) => i.name === ADJUST_ITEM);
  adj.amount += greyTarget - sum;
  adj.rate = adj.amount; // qty is 1 job
  groups.forEach((g) => { g.total = g.items.reduce((s, i) => s + i.amount, 0); });

  const grey = groups.reduce((s, g) => s + g.total, 0);
  const finishing = boq.type.id === 'grey' ? null : { amount: total - grey, covers };
  return { ok: true, rate, total, grey, groups, finishing };
}

// Units offered in the editable BOQ rows (a dropdown, so units stay consistent).
export const UNITS = ['No', 'Bag', 'Ton', 'Kg', 'Cft', 'Sft', 'Rft', 'Cum', 'Sqm', 'Bottle', 'Job', 'Month', 'Day'];

// Row groups in the editable BOQ. B is finishing: empty for grey structure, ready for tiles, paint and so on.
export const ROW_GROUPS = [
  { code: 'A-1', name: 'Main materials' },
  { code: 'A-2', name: 'Other materials and services' },
  { code: 'A-3', name: 'Labour' },
  { code: 'B', name: 'Finishing' },
];

// Flattens a priced BOQ into editable rows: { id, group, name, unit, qty, rate } (qty and rate as strings).
export function rowsFromPriced(priced) {
  let id = 0;
  const rows = [];
  priced.groups.forEach((g) => g.items.forEach((it) => rows.push({
    id: ++id, group: g.code, name: it.name, unit: it.unit, qty: String(it.qty), rate: String(it.rate),
  })));
  if (priced.finishing) {
    rows.push({ id: ++id, group: 'B', name: 'Finishing package (tiles, paint, woodwork, fittings)', unit: 'Job', qty: '1', rate: String(priced.finishing.amount) });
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
