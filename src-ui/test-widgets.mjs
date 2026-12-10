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

// --- BOQ calculator
w = await boot('boq-calculator/index.html');
const d = w.document;
ok(!!d.querySelector('.msw-boq'), 'BOQ calculator renders on /boq-calculator/');
ok(['boq-plot', 'boq-storey', 'boq-type'].every((id) => d.getElementById(id)?.tagName === 'SELECT'), 'all three inputs are dropdowns');
ok(!d.querySelector('.msw-boq input[type="number"], .msw-boq input[type="text"]'), 'no typed inputs');
const num = (s) => Number(s.replace(/[^\d]/g, ''));
const meta = () => [...d.querySelectorAll('.msw-boq-meta strong')].map((e) => e.textContent);
const pick = async (id, v) => { const el = d.getElementById(id); el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(); };
ok(meta()[1] === '2,030 sft', `5 Marla double default covered area -> ${meta()[1]}`);
// every group header equals the sum of its row amounts, and the total equals the sum of groups
const groupsOk = () => [...d.querySelectorAll('.msw-boq-group')].filter((g) => g.querySelector('tbody')).every((g) => {
  const rows = [...g.querySelectorAll('tbody tr')].map((r) => num(r.lastElementChild.textContent));
  return rows.reduce((s, n) => s + n, 0) === num(g.querySelector('.msw-boq-group-head strong').textContent);
});
ok(groupsOk(), 'each BOQ group total equals the sum of its rows');
const greyTotal = num(d.querySelector('.msw-boq-total .msw-result-value').textContent);
const groupSum = [...d.querySelectorAll('.msw-boq-group-head strong')].reduce((s, e) => s + num(e.textContent), 0);
ok(greyTotal === groupSum, `grey total ${greyTotal} equals sum of groups ${groupSum}`);
const perSft = greyTotal / 2030;
ok(perSft >= 2900 && perSft <= 3000, `5 Marla double grey cost per sft ${Math.round(perSft)} sits inside the published 2,900 to 3,000`);
await pick('boq-storey', 'double-mumty');
ok(meta()[1] === '2,200 sft', `adding a mumty adds 170 sft -> ${meta()[1]}`);
await pick('boq-plot', '1k');
ok(meta()[1] === '8,350 sft' && groupsOk(), `1 Kanal double + mumty -> ${meta()[1]}, groups still add up`);
await pick('boq-type', 'turnkey');
let tot = d.querySelector('.msw-boq-total .msw-result-value').textContent;
ok(/ to /.test(tot) && !/\+$/.test(tot), `turnkey shows a closed range -> ${tot}`);
await pick('boq-type', 'semi');
tot = d.querySelector('.msw-boq-total .msw-result-value').textContent;
ok(/\+$/.test(tot), `semi furnished (premium rate) shows an open upper bound -> ${tot}`);
await pick('boq-type', 'full');
ok(d.querySelector('.msw-boq').textContent.includes('Quote on request'), 'full furnished shows quote on request, no invented rate');
ok(decodeURIComponent(d.querySelector('.msw-boq-actions a').getAttribute('href')).includes('1 Kanal, Double storey + mumty, Full furnished'), 'WhatsApp message carries the selections');

// --- other pages are untouched by the bundle
w = await boot('index.html');
ok(!w.document.querySelector('.msw-card'), 'homepage has no widget mount, bundle does nothing');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
