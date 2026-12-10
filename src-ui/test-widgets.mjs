// Loads the real pages in jsdom, runs the built bundle, and exercises the widgets.
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const js = fs.readFileSync(new URL('../assets/widgets/widgets.js', import.meta.url), 'utf8');
const page = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const tick = () => new Promise((r) => setTimeout(r, 30));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

async function boot(file) {
  const dom = new JSDOM(page(file).replace(/<script[^>]*src=[^>]*><\/script>/g, ''), { url: 'https://example.test/' + file, runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.eval(js);
  await tick();
  return dom.window;
}
async function type(w, el, value) {
  el.value = value;
  el.dispatchEvent(new w.Event('input', { bubbles: true }));
  await tick();
}

// --- Calculator
let w = await boot('services/pricing/index.html');
const root = w.document.getElementById('ms-cost-calc');
ok(root && root.querySelector('.msw-card'), 'calculator renders on pricing page');
const area = w.document.getElementById('msw-area');
await type(w, area, '2000');
let result = w.document.querySelector('.msw-result-value').textContent;
ok(/58\.0 lakh to 60\.0 lakh/.test(result), `grey 2000 sq ft = 2000x2900..3000 -> "${result}"`);
w.document.querySelector('input[value="premium"]').click(); await tick();
result = w.document.querySelector('.msw-result-value').textContent;
ok(/1\.20 crore to 1\.40 crore\+/.test(result), `premium 2000 sq ft shows open-ended upper bound -> "${result}"`);
await type(w, area, '50');
ok(!!w.document.querySelector('.msw-error'), 'invalid area (50) shows an error and no range');
const href = w.document.querySelector('.msw-btn').getAttribute('href');
ok(href.startsWith('https://wa.me/923061982828?text='), 'WhatsApp link targets the business number');
await type(w, area, '2000');
ok(decodeURIComponent(w.document.querySelector('.msw-btn').getAttribute('href')).includes('2000 sq ft'), 'WhatsApp message carries the entered area');

// --- Area finder (its mount was removed from /areas/ on 2026-11-20; test runs again if it comes back)
if (page("areas/index.html").includes("ms-area-finder")) {
w = await boot('areas/index.html');
ok(!!w.document.querySelector('.msw-finder'), 'area finder renders on areas hub');
const q = w.document.getElementById('msw-area-q');
await type(w, q, 'johar');
const links = [...w.document.querySelectorAll('.msw-matches a')].map((a) => a.getAttribute('href'));
ok(links.includes('/areas/johar-town-lahore/'), `search "johar" finds Johar Town -> ${links.join(', ')}`);
await type(w, q, 'zzzz');
ok(w.document.querySelectorAll('.msw-matches a').length === 0, 'no-match query lists nothing');
const total = Number((w.document.querySelector('.msw-finder .msw-note').textContent.match(/\d+/) || [0])[0]);
await type(w, q, '');
const count = Number((w.document.querySelector('.msw-finder .msw-note').textContent.match(/(\d+) areas/) || [0, 0])[1]);
ok(count >= 80, `finder indexed ${count} areas from the page`);
} else console.log("SKIP area finder: no mount on /areas/");

// --- BOQ generator
w = await boot('boq-calculator/index.html');
const d = w.document;
ok(!!d.querySelector('.msw-boq'), 'BOQ generator renders on /boq-calculator/');
ok(['boq-plot', 'boq-storey', 'boq-type', 'boq-grade'].every((id) => d.getElementById(id)?.tagName === 'SELECT'), 'plot, storeys, type and grade are dropdowns');
const rateEl = d.getElementById('boq-rate');
ok(rateEl && rateEl.type === 'number' && rateEl.value === '' && d.querySelector('label[for="boq-rate"]').textContent.includes('per sq ft'), 'rate is an optional number input, empty by default');
const num = (s) => Number(String(s).replace(/[^\d]/g, ''));
const meta = () => [...d.querySelectorAll('.msw-boq-meta strong')].map((e) => e.textContent);
const grandNum = () => num(d.querySelector('.msw-boq-total .msw-result-value')?.textContent || '');
const pick = async (id, v) => { const el = d.getElementById(id); el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(); };
const rowsOf = (code) => [...d.querySelectorAll(`.msw-boq-group[data-group="${code}"] tbody tr`)];
const allRows = () => [...d.querySelectorAll('.msw-boq-group tbody tr')];
const cell = (tr, i) => tr.querySelectorAll('td')[i];
const rowByName = (name) => allRows().find((tr) => cell(tr, 0).querySelector('input').value === name);
const rateIn = (tr) => cell(tr, 3).querySelector('input');
const amountOf = (tr) => num(tr.querySelector('.msw-amt').textContent);
const groupSub = (code) => num(d.querySelector(`.msw-boq-group[data-group="${code}"] tfoot td:nth-child(2)`).textContent);
const groupsPresent = () => [...d.querySelectorAll('.msw-boq-group')].map((g) => g.dataset.group);
const compareRows = () => [...d.querySelectorAll('.msw-boq-compare tbody tr')].map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent));
// every row: qty x rate = amount; every group subtotal adds up; the total is the sum of the rows
const consistent = (expect) => {
  const rowsOk = allRows().every((tr) => Math.round(Number(cell(tr, 1).querySelector('input').value) * Number(rateIn(tr).value)) === amountOf(tr));
  const groupsOk = groupsPresent().every((c) => rowsOf(c).reduce((s, tr) => s + amountOf(tr), 0) === groupSub(c));
  const sub = allRows().reduce((s, tr) => s + amountOf(tr), 0);
  return rowsOk && groupsOk && (expect === undefined || sub === expect);
};

// defaults match the 5 Marla sheet
ok(meta().join(' | ') === "5 Marla (25' x 45') | 2,250 Sq. Ft. | G + 1 (Double) | Grey structure | December 2026 | Standard Grade", `sheet header -> ${meta().join(' | ')}`);
ok(groupSub('A-1') === 3804000 && groupSub('A-2') === 1365225 && groupSub('A-3') === 1372500, 'subtotals A-1 3,804,000 / A-2 1,365,225 / A-3 1,372,500');
ok(consistent(6541725) && grandNum() === 6541725, 'TOTAL COST (Standard Grade) = Rs 6,541,725');
ok(/Cost per Sq\. Ft\. Rs 2,907/.test(d.querySelector('.msw-boq-total').textContent), 'cost per sq ft 2,907');
let cmp = compareRows();
ok(cmp[0][0] === 'Economical' && cmp[0][1] === '2,700' && cmp[0][3] === '6,075,000', `Economical 2,700 -> 6,075,000 (${cmp[0].join(' ')})`);
ok(cmp[1][0] === 'Standard Grade (This BOQ)' && cmp[1][3] === '6,541,725', 'Standard marked as This BOQ');
ok(cmp[2][0] === 'Premium' && cmp[2][1] === '3,500' && cmp[2][3] === '7,875,000', 'Premium 3,500 -> 7,875,000');
ok(cmp.length === 3, 'no extra comparison row while the BOQ is unedited');
ok(!groupsPresent().includes('B'), 'grey structure has no finishing table');
ok(allRows().every((tr) => tr.querySelector('input[type="text"]') && tr.querySelector('select') && tr.querySelectorAll('input[type="number"]').length === 2), 'every row has editable item, qty, unit and rate');

// grades
await pick('boq-grade', 'economical');
ok(consistent(6075000) && grandNum() === 6075000 && meta()[5] === 'Economical', 'Economical grade rebuilds the BOQ to 6,075,000');
await pick('boq-grade', 'premium');
ok(consistent(7875000), 'Premium grade rebuilds the BOQ to 7,875,000');
await pick('boq-grade', 'standard');

// the visitor's own prices
w.localStorage.clear();
const cement = rowByName('Cement');
const cementQty = Number(cell(cement, 1).querySelector('input').value);
await type(w, rateIn(cement), '1400');
ok(amountOf(rowByName('Cement')) === cementQty * 1400 && rowByName('Cement').classList.contains('msw-custom'), 'new cement price updates its amount and is highlighted');
ok(consistent(6541725 - cementQty * 150), 'total follows the new cement price');
ok(JSON.parse(w.localStorage.getItem('msc-boq-prices')).Cement === 1400, 'price is saved on the device');
ok(compareRows().some((r) => r[0] === 'Your BOQ'), 'comparison shows a Your BOQ row once prices change');
await pick('boq-plot', '10m');
ok(meta()[1] === '4,550 Sq. Ft.' && rateIn(rowByName('Cement')).value === '1400' && rowByName('Cement').classList.contains('msw-custom'), 'own price stays after changing to 10 Marla (35 x 65 x 2 = 4,550)');
await pick('boq-grade', 'premium');
ok(rateIn(rowByName('Cement')).value === '1400' && consistent(), 'own price stays after changing grade, and the BOQ still adds up');
rowByName('Cement').querySelector('.msw-undo').click(); await tick();
ok(!rowByName('Cement').classList.contains('msw-custom') && w.localStorage.getItem('msc-boq-prices') === null, 'undo puts the market price back and clears storage');
await type(w, rateIn(rowByName('Steel Grade-60')), '240000');
await type(w, rateIn(rowByName('Bricks')), '22');
ok(d.querySelectorAll('tr.msw-custom').length === 2, 'two own prices highlighted');
[...d.querySelectorAll('.msw-reset')].find((b) => b.textContent.includes('market prices')).click(); await tick();
ok(d.querySelectorAll('tr.msw-custom').length === 0 && w.localStorage.getItem('msc-boq-prices') === null, 'Reset all to market prices clears every own price');
await pick('boq-plot', '5m');
await pick('boq-grade', 'standard');
ok(grandNum() === 6541725, 'back to the 5 Marla sheet total');

// quantities, added rows, deletes, overhead and profit
const bricks = rowByName('Bricks');
await type(w, cell(bricks, 1).querySelector('input'), '40000');
ok(amountOf(rowByName('Bricks')) === 40000 * 24, 'editing bricks qty updates its amount');
d.querySelector('.msw-boq-group[data-group="A-2"] .msw-add').click(); await tick();
const added = rowsOf('A-2').find((tr) => cell(tr, 0).querySelector('input').value === '');
await type(w, cell(added, 0).querySelector('input'), 'Boundary wall');
await type(w, cell(rowByName('Boundary wall'), 1).querySelector('input'), '2');
await type(w, rateIn(rowByName('Boundary wall')), '100000');
ok(amountOf(rowByName('Boundary wall')) === 200000 && consistent(), 'added row: 2 x 100,000 = 200,000 and totals follow');
const before = allRows().length, sub0 = allRows().reduce((s, tr) => s + amountOf(tr), 0), guardAmt = amountOf(rowByName('Guard Salary'));
rowByName('Guard Salary').querySelector('.msw-del').click(); await tick();
ok(allRows().length === before - 1 && allRows().reduce((s, tr) => s + amountOf(tr), 0) === sub0 - guardAmt, 'deleting a row removes it and its amount');
const subtotal = allRows().reduce((s, tr) => s + amountOf(tr), 0);
await type(w, d.getElementById('boq-oh'), '5');
await type(w, d.getElementById('boq-pr'), '10');
ok(grandNum() === subtotal + Math.round(subtotal * 0.05) + Math.round(subtotal * 0.10), `overhead 5% + profit 10% on subtotal -> ${grandNum()}`);
await type(w, d.getElementById('boq-oh'), '0');
await type(w, d.getElementById('boq-pr'), '0');
[...d.querySelectorAll('.msw-reset')].find((b) => b.textContent.includes('Undo row edits')).click(); await tick();
ok(consistent(6541725) && !rowByName('Boundary wall'), 'undo row edits restores the starting rows');

// typed rate overrides the grade
await type(w, rateEl, '3000');
ok(consistent(2250 * 3000) && meta()[5] === 'Custom rate', 'rate 3,000 makes the BOQ add up to 2,250 x 3,000');
await type(w, rateEl, '100');
ok(!!d.querySelector('.msw-boq .msw-error') && allRows().length > 0, 'out-of-range rate shows an error and keeps the rows');
await type(w, rateEl, '');
ok(consistent(6541725) && !d.querySelector('.msw-boq .msw-error'), 'clearing the rate goes back to the grade');

// other types and storeys
await pick('boq-storey', 'double-mumty');
await pick('boq-plot', '1k');
await pick('boq-type', 'turnkey');
ok(meta()[1] === '9,250 Sq. Ft.', '1 Kanal double + mumty = 50 x 90 x 2 + 250 = 9,250 sft');
ok(consistent() && rowsOf('B').length === 1 && groupSub('B') === 9250 * 1100, 'turnkey adds a finishing row of 9,250 x (4,000 - 2,900)');
await pick('boq-type', 'full');
ok(!groupsPresent().includes('B') || rowsOf('B').length === 0, 'full furnished: finishing quoted separately, no package row');
await type(w, rateEl, '1000');
ok(/at least Rs/.test(d.querySelector('.msw-boq .msw-error').textContent), 'full furnished below grey cost explains the minimum');
await type(w, rateEl, '9000');
ok(consistent(9250 * 9000), 'full furnished at 9,000 adds up');
ok(decodeURIComponent(d.querySelector('.msw-boq-actions a').getAttribute('href')).includes("1 Kanal (50' x 90'), G + 1 (Double) + Mumty, Full furnished, 9,250 sq ft covered, Custom rate. Total Rs"), 'WhatsApp message carries selections and total');

// --- other pages are untouched by the bundle
w = await boot('index.html');
ok(!w.document.querySelector('.msw-card'), 'homepage has no widget mount, bundle does nothing');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
