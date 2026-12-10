// Loads the real pages in jsdom, runs the built bundle, and exercises the widgets.
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const js = fs.readFileSync(new URL('../assets/widgets/widgets.js', import.meta.url), 'utf8');
const page = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const tick = () => new Promise((r) => setTimeout(r, 30));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

async function boot(file) {
  const dom = new JSDOM(page(file).replace(/<script[^>]*src=[^>]*><\/script>/g, ''), { runScripts: 'outside-only', pretendToBeVisual: true });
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
ok(['boq-plot', 'boq-storey', 'boq-type'].every((id) => d.getElementById(id)?.tagName === 'SELECT'), 'plot, storeys and type are dropdowns');
const rateEl = d.getElementById('boq-rate');
ok(rateEl && rateEl.type === 'number' && d.querySelector('label[for="boq-rate"]').textContent.includes('per sq ft'), 'rate is a number input labelled per sq ft');
const num = (s) => Number(String(s).replace(/[^\d]/g, ''));
const meta = () => [...d.querySelectorAll('.msw-boq-meta strong')].map((e) => e.textContent);
const grandNum = () => num(d.querySelector('.msw-boq-total .msw-result-value')?.textContent || '');
const pick = async (id, v) => { const el = d.getElementById(id); el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(); };
const rowsOf = (code) => [...d.querySelectorAll(`.msw-boq-group[data-group="${code}"] tbody tr`)];
const allRows = () => [...d.querySelectorAll('.msw-boq-group tbody tr')];
const cell = (tr, i) => tr.querySelectorAll('td')[i];
const amountOf = (tr) => num(tr.querySelector('.msw-amt').textContent);
const groupHead = (code) => num(d.querySelector(`.msw-boq-group[data-group="${code}"] .msw-boq-group-head strong`).textContent);
// every row: qty x rate = amount; every group adds up; grand total = sum of rows (+ overhead + profit)
const consistent = (expectSubtotal) => {
  const rowsOk = allRows().every((tr) => {
    const q = Number(cell(tr, 2).querySelector('input').value), r = Number(cell(tr, 3).querySelector('input').value);
    return Math.round(q * r) === amountOf(tr);
  });
  const groupsOk = ['A-1', 'A-2', 'A-3', 'B'].every((c) => rowsOf(c).reduce((s, tr) => s + amountOf(tr), 0) === groupHead(c));
  const sub = allRows().reduce((s, tr) => s + amountOf(tr), 0);
  return rowsOk && groupsOk && (expectSubtotal === undefined || sub === expectSubtotal);
};

ok(rateEl.value === '2900' && meta()[1] === '2,030 sft', `defaults: 5 Marla double, grey rate pre-filled -> ${rateEl.value}, ${meta()[1]}`);
ok(consistent(2030 * 2900) && grandNum() === 2030 * 2900, 'starting BOQ adds up to 2,030 x 2,900 with 0% overhead and profit');
ok(rowsOf('B').length === 0 && !!d.querySelector('.msw-boq-group[data-group="B"] .msw-add'), 'grey structure: finishing group is empty but has an Add row button');
ok(allRows().every((tr) => tr.querySelector('input[type="text"]') && tr.querySelector('select') && tr.querySelectorAll('input[type="number"]').length === 2), 'every row has editable description, unit dropdown, qty and rate');

// edit a quantity
const bricks = rowsOf('A-1')[0];
await type(w, cell(bricks, 2).querySelector('input'), '40000');
ok(amountOf(bricks) === 40000 * Number(cell(bricks, 3).querySelector('input').value), 'editing bricks qty updates its amount');
ok(consistent() && grandNum() === allRows().reduce((s, tr) => s + amountOf(tr), 0), 'group and grand totals follow the edit');

// add a finishing row
d.querySelector('.msw-boq-group[data-group="B"] .msw-add').click(); await tick();
const tile = rowsOf('B')[0];
await type(w, cell(tile, 0).querySelector('input'), 'Floor tiles, supply and fix');
const unitSel = cell(tile, 1).querySelector('select'); unitSel.value = 'Sft'; unitSel.dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
await type(w, cell(rowsOf('B')[0], 2).querySelector('input'), '1800');
await type(w, cell(rowsOf('B')[0], 3).querySelector('input'), '250');
ok(amountOf(rowsOf('B')[0]) === 450000 && groupHead('B') === 450000, 'added tile row: 1,800 sft x 250 = 4,50,000');

// delete a row
const before = allRows().length, sub0 = allRows().reduce((s, tr) => s + amountOf(tr), 0);
const guard = rowsOf('A-2').find((tr) => cell(tr, 0).querySelector('input').value === 'Guard salary');
const guardAmt = amountOf(guard);
guard.querySelector('.msw-del').click(); await tick();
ok(allRows().length === before - 1 && allRows().reduce((s, tr) => s + amountOf(tr), 0) === sub0 - guardAmt, 'deleting a row removes it and its amount');

// overhead and profit
const subtotal = allRows().reduce((s, tr) => s + amountOf(tr), 0);
await type(w, d.getElementById('boq-oh'), '5');
await type(w, d.getElementById('boq-pr'), '10');
ok(grandNum() === subtotal + Math.round(subtotal * 0.05) + Math.round(subtotal * 0.10), `overhead 5% + profit 10% on subtotal -> ${grandNum()}`);

// reset and rebuild
d.querySelector('.msw-reset').click(); await tick();
ok(rowsOf('B').length === 0 && consistent(2030 * 2900), 'reset restores the starting rows');
await type(w, rateEl, '');
ok(!!d.querySelector('.msw-boq .msw-error') && allRows().length > 0, 'empty rate shows an error and keeps the rows');
await type(w, rateEl, '3250');
ok(consistent(2030 * 3250), 'typed rate 3,250 rebuilds a BOQ that adds up to 2,030 x 3,250');
await pick('boq-storey', 'double-mumty');
await pick('boq-plot', '1k');
await pick('boq-type', 'turnkey');
ok(rateEl.value === '4000' && meta()[1] === '8,350 sft', 'turnkey resets the rate to 4,000; 1 Kanal double + mumty = 8,350 sft');
ok(consistent(8350 * 4000) && rowsOf('B').length === 1, 'turnkey BOQ adds up and includes a finishing package row');
const greyPart = ['A-1', 'A-2', 'A-3'].reduce((s, c) => s + groupHead(c), 0);
ok(greyPart === Math.round(8350 * 4000 * 2900 / 4000), `turnkey grey part follows the published 2,900 of 4,000 split -> ${greyPart}`);
await pick('boq-type', 'full');
ok(rateEl.value === '' && !!d.querySelector('.msw-boq .msw-error'), 'full furnished starts empty and asks for a rate');
await type(w, rateEl, '1000');
ok(/at least Rs/.test(d.querySelector('.msw-boq .msw-error').textContent), 'full furnished below grey cost explains the minimum');
await type(w, rateEl, '9000');
ok(consistent(8350 * 9000), 'full furnished at 9,000 adds up');
ok(decodeURIComponent(d.querySelector('.msw-boq-actions a').getAttribute('href')).includes('Full furnished, about 8,350 sq ft covered. Grand total Rs'), 'WhatsApp message carries selections and grand total');

// --- other pages are untouched by the bundle
w = await boot('index.html');
ok(!w.document.querySelector('.msw-card'), 'homepage has no widget mount, bundle does nothing');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
