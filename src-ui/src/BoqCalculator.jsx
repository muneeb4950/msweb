import { useState } from 'react';
import { RATES_DATE, SCOPES, WHATSAPP } from './rates.js';
import {
  PLOTS, STOREYS, TYPES, UNITS, ROW_GROUPS, buildBoq, priceBoq, defaultRate, rowsFromPriced, rowAmount, num,
  RATE_MIN, RATE_MAX, BOQ_PRICES_DATE, SPECS, EXCLUSIONS,
} from './boq-data.js';

// Pakistani digit grouping: 38,04,000
const pk = (n) => Math.round(n).toLocaleString('en-IN');
const rs = (n) => `Rs ${pk(n)}`;
const words = (n) => (n >= 1e7 ? `${(n / 1e7).toFixed(2)} crore` : `${(n / 1e5).toFixed(1)} lakh`);
const qtyText = (q) => (Number.isInteger(q) ? pk(q) : q.toFixed(1));
const pct = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '');

function Select({ id, label, value, onChange, options }) {
  return (
    <div className="msw-boq-field">
      <label className="msw-label" htmlFor={id}>{label}</label>
      <select id={id} className="msw-input msw-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.name}</option>
        ))}
      </select>
    </div>
  );
}

function Head({ n, title, sub }) {
  return (
    <div className="msw-boq-head">
      <span className="msw-boq-num">{String(n).padStart(2, '0')}</span>
      <div className="msw-boq-head-txt">
        <h3>{title}</h3>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}

export default function BoqCalculator() {
  const [plotId, setPlotId] = useState('5m');
  const [storeyId, setStoreyId] = useState('double');
  const [typeId, setTypeId] = useState('grey');
  const [rate, setRateRaw] = useState(String(defaultRate('grey')));

  const b = buildBoq(plotId, storeyId, typeId);
  const priced = priceBoq(b, rate);
  const [rows, setRows] = useState(() => (priced.ok ? rowsFromPriced(priced) : []));
  const [overhead, setOverhead] = useState('0');
  const [profit, setProfit] = useState('0');

  // A new plot, storey, type or valid rate rebuilds the BOQ rows straight away.
  // An invalid rate keeps the rows as they are.
  const rebuild = (pl, st, ty, rt) => {
    const p2 = priceBoq(buildBoq(pl, st, ty), rt);
    if (p2.ok) setRows(rowsFromPriced(p2));
  };
  const setPlot = (v) => { setPlotId(v); rebuild(v, storeyId, typeId, rate); };
  const setStorey = (v) => { setStoreyId(v); rebuild(plotId, v, typeId, rate); };
  const setType = (v) => { const r = String(defaultRate(v)); setTypeId(v); setRateRaw(r); rebuild(plotId, storeyId, v, r); };
  const setRate = (v) => { setRateRaw(v); rebuild(plotId, storeyId, typeId, v); };
  const reset = () => rebuild(plotId, storeyId, typeId, rate);

  const update = (id, field, value) => setRows((rs0) => rs0.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  const remove = (id) => setRows((rs0) => rs0.filter((r) => r.id !== id));
  const add = (group) => setRows((rs0) => {
    const id = rs0.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    const row = { id, group, name: '', unit: group === 'B' ? 'Sft' : 'No', qty: '', rate: '' };
    const last = rs0.map((r) => r.group).lastIndexOf(group);
    const at = last >= 0 ? last + 1 : rs0.length;
    return [...rs0.slice(0, at), row, ...rs0.slice(at)];
  });

  const groupTotal = (code) => rows.filter((r) => r.group === code).reduce((s, r) => s + rowAmount(r), 0);
  const subtotal = rows.reduce((s, r) => s + rowAmount(r), 0);
  const ohPct = num(overhead) ?? 0;
  const prPct = num(profit) ?? 0;
  const ohAmt = Math.round((subtotal * ohPct) / 100);
  const prAmt = Math.round((subtotal * prPct) / 100);
  const grand = subtotal + ohAmt + prAmt;
  const hasRows = rows.length > 0;

  const published = b.type.rate;
  const rateHint = published
    ? `Our published ${published.name.toLowerCase()} rate: Rs ${pk(published.min)} to ${pk(published.max)}${published.open ? '+' : ''} per sq ft (${RATES_DATE}). Change it to start from your own rate.`
    : 'We have no published full furnished rate. Enter the rate you want to start from.';

  const summary = `${b.plot.name}, ${b.storey.name}, ${b.type.name}, about ${pk(b.total)} sq ft covered`;
  const message = hasRows
    ? `Hello, I made a BOQ with your generator: ${summary}. Grand total ${rs(grand)} (${rows.length} items). I'd like a free site visit and an exact quote.`
    : `Hello, I used the BOQ generator: ${summary}. I'd like a free site visit and an exact quote.`;
  const waHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;

  const tiers = ['grey', 'standard', 'premium'].map((id) => SCOPES.find((s) => s.id === id));
  const selectedScope = published ? published.id : null;
  const mats = rows.filter((r) => r.group === 'A-1' && num(r.qty) !== null);

  return (
    <div className="msw-card msw-boq">
      <h2 className="msw-title">Your BOQ</h2>
      <p className="msw-note">Start by choosing plot size, storeys, project type and a rate per sq ft. Then edit any row, add your own items and enter overhead and profit.</p>

      <div className="msw-boq-form">
        <Select id="boq-plot" label="Plot size" value={plotId} onChange={setPlot} options={PLOTS} />
        <Select id="boq-storey" label="Storeys" value={storeyId} onChange={setStorey} options={STOREYS} />
        <Select id="boq-type" label="Project type" value={typeId} onChange={setType} options={TYPES} />
        <div className="msw-boq-field">
          <label className="msw-label" htmlFor="boq-rate">Rate (Rs per sq ft)</label>
          <input id="boq-rate" className="msw-input" type="number" inputMode="numeric" min={RATE_MIN} max={RATE_MAX} step="50"
            placeholder="e.g. 2900" value={rate} aria-describedby="boq-rate-hint" aria-invalid={!priced.ok}
            onInput={(e) => setRate(e.target.value)} />
        </div>
      </div>
      <p id="boq-rate-hint" className="msw-note">{rateHint} Changing these four rebuilds the BOQ and replaces your edits.</p>
      {!priced.ok && <p className="msw-error" role="alert">{priced.error}</p>}

      <div className="msw-boq-meta">
        <div><span>Plot</span><strong>{b.plot.name}</strong></div>
        <div><span>Covered area</span><strong>{pk(b.total)} sft</strong></div>
        <div><span>Storeys</span><strong>{b.storey.name}</strong></div>
        <div><span>Scope</span><strong>{b.type.name}</strong></div>
        <div><span>Starting rate</span><strong>{priced.ok ? `Rs ${pk(priced.rate)} / sft` : 'Not set'}</strong></div>
      </div>

      <div className="msw-boq-total" aria-live="polite">
        {hasRows ? (
          <>
            <span className="msw-result-label">Grand total</span>
            <span className="msw-result-value">{rs(grand)}</span>
            <span className="msw-result-label">About {words(grand)} · Rs {pk(grand / b.total)} per sft of covered area</span>
          </>
        ) : (
          <span className="msw-result-label">Enter a rate per sq ft to build your BOQ.</span>
        )}
      </div>

      {/* 01 */}
      {hasRows && (
        <section className="msw-boq-sec">
          <Head n={1} title="Cost summary" sub="Part-wise totals and share of cost" />
          <table className="msw-boq-table">
            <thead><tr><th>Part</th><th className="r">Amount</th><th className="r">Share</th></tr></thead>
            <tbody>
              {ROW_GROUPS.map((g) => ({ ...g, amount: groupTotal(g.code) })).filter((g) => g.amount > 0).map((g) => (
                <tr key={g.code}><td>{g.code} {g.name}</td><td className="r">{rs(g.amount)}</td><td className="r">{pct(g.amount, grand)}</td></tr>
              ))}
              {ohAmt > 0 && <tr><td>Overhead ({ohPct}%)</td><td className="r">{rs(ohAmt)}</td><td className="r">{pct(ohAmt, grand)}</td></tr>}
              {prAmt > 0 && <tr><td>Profit ({prPct}%)</td><td className="r">{rs(prAmt)}</td><td className="r">{pct(prAmt, grand)}</td></tr>}
            </tbody>
            <tfoot><tr><td>Grand total</td><td className="r">{rs(grand)}</td><td className="r">100%</td></tr></tfoot>
          </table>
        </section>
      )}

      {/* 02 */}
      <section className="msw-boq-sec">
        <Head n={2} title="Covered area statement" sub="Floor-wise covered area, measured slab to slab" />
        <table className="msw-boq-table">
          <thead><tr><th>Floor</th><th className="r">Covered area</th></tr></thead>
          <tbody>
            {b.floors.map((fl) => (
              <tr key={fl.name}><td>{fl.name}</td><td className="r">{pk(fl.area)} sft</td></tr>
            ))}
          </tbody>
          <tfoot><tr><td>Total</td><td className="r">{pk(b.total)} sft</td></tr></tfoot>
        </table>
        <p className="msw-note">
          Based on about 90% of plot area per floor. If your drawings differ, edit the quantities below; see{' '}
          <a href="/guides/marla-to-square-feet-and-covered-area-in-lahore/">Marla to sq ft and covered area</a>.
        </p>
      </section>

      {/* 03 */}
      {mats.length > 0 && (
        <section className="msw-boq-sec">
          <Head n={3} title="Material summary" sub="Main materials from your BOQ" />
          <div className="msw-boq-mats">
            {mats.map((r) => (
              <div key={r.id}><strong>{qtyText(num(r.qty))}</strong><span>{r.unit === 'No' ? '' : `${r.unit} `}{r.name || 'Unnamed item'}</span></div>
            ))}
          </div>
        </section>
      )}

      {/* 04 */}
      {hasRows && (
        <section className="msw-boq-sec">
          <Head n={4} title="Detailed quantities, rate and amount" sub="Edit any description, unit, quantity or rate. Amounts update as you type." />
          {ROW_GROUPS.map((g) => {
            const gr = rows.filter((r) => r.group === g.code);
            return (
              <div key={g.code} className="msw-boq-group" data-group={g.code}>
                <div className="msw-boq-group-head"><span>{g.code}</span> {g.name}<strong>{rs(groupTotal(g.code))}</strong></div>
                <div className="msw-boq-scroll">
                  <table className="msw-boq-table msw-boq-edit">
                    <thead><tr><th>Description</th><th>Unit</th><th className="r">Qty</th><th className="r">Rate (Rs)</th><th className="r">Amount</th><th><span className="msw-sr">Delete</span></th></tr></thead>
                    <tbody>
                      {gr.map((r) => {
                        const label = r.name || 'new item';
                        return (
                          <tr key={r.id}>
                            <td><input className="msw-cell msw-cell-name" type="text" value={r.name} placeholder="Item description"
                              aria-label="Description" onInput={(e) => update(r.id, 'name', e.target.value)} /></td>
                            <td><select className="msw-cell msw-cell-unit" value={r.unit} aria-label={`Unit for ${label}`}
                              onChange={(e) => update(r.id, 'unit', e.target.value)}>
                              {(UNITS.includes(r.unit) ? UNITS : [r.unit, ...UNITS]).map((u) => <option key={u} value={u}>{u}</option>)}
                            </select></td>
                            <td className="r"><input className="msw-cell msw-cell-num" type="number" inputMode="decimal" min="0" step="any" value={r.qty}
                              aria-label={`Quantity for ${label}`} aria-invalid={r.qty !== '' && num(r.qty) === null}
                              onInput={(e) => update(r.id, 'qty', e.target.value)} /></td>
                            <td className="r"><input className="msw-cell msw-cell-num" type="number" inputMode="decimal" min="0" step="any" value={r.rate}
                              aria-label={`Rate for ${label}`} aria-invalid={r.rate !== '' && num(r.rate) === null}
                              onInput={(e) => update(r.id, 'rate', e.target.value)} /></td>
                            <td className="r nw msw-amt">{pk(rowAmount(r))}</td>
                            <td><button type="button" className="msw-del" aria-label={`Delete ${label}`} onClick={() => remove(r.id)}>×</button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <button type="button" className="msw-add" onClick={() => add(g.code)}>+ Add row to {g.name.toLowerCase()}</button>
              </div>
            );
          })}

          <div className="msw-boq-oh">
            <div className="msw-boq-field">
              <label className="msw-label" htmlFor="boq-oh">Overhead (%)</label>
              <input id="boq-oh" className="msw-input" type="number" inputMode="decimal" min="0" max="100" step="0.5" value={overhead}
                onInput={(e) => setOverhead(e.target.value)} />
            </div>
            <div className="msw-boq-field">
              <label className="msw-label" htmlFor="boq-pr">Profit (%)</label>
              <input id="boq-pr" className="msw-input" type="number" inputMode="decimal" min="0" max="100" step="0.5" value={profit}
                onInput={(e) => setProfit(e.target.value)} />
            </div>
          </div>
          <table className="msw-boq-table msw-boq-totals">
            <tbody>
              <tr><td>Subtotal</td><td className="r">{rs(subtotal)}</td></tr>
              <tr><td>Overhead ({ohPct}%)</td><td className="r">{rs(ohAmt)}</td></tr>
              <tr><td>Profit ({prPct}%)</td><td className="r">{rs(prAmt)}</td></tr>
            </tbody>
            <tfoot><tr><td>Grand total</td><td className="r">{rs(grand)}</td></tr></tfoot>
          </table>
          <p className="msw-note">
            Overhead and profit are worked out on the subtotal. Leave them at 0 if your contractor&rsquo;s rates already include
            them. The starting rows use quantities scaled to your covered area and {BOQ_PRICES_DATE} Lahore prices adjusted to your
            rate per sq ft.
          </p>
          <button type="button" className="msw-add msw-reset" onClick={reset} disabled={!priced.ok}>Reset BOQ to the starting rows</button>
        </section>
      )}

      {/* 05 */}
      <section className="msw-boq-sec">
        <Head n={5} title="Cost per sft" sub={`Our package rates for ${pk(b.total)} sft, as of ${RATES_DATE}`} />
        <div className="msw-boq-tiers">
          {tiers.map((t) => (
            <div key={t.id} className={`msw-boq-tier${t.id === selectedScope ? ' is-on' : ''}`}>
              <span className="msw-boq-tier-name">{t.name}</span>
              <strong>Rs {pk(t.min)} to {pk(t.max)}{t.open ? '+' : ''} / sft</strong>
              <span>Total {words(t.min * b.total)} to {words(t.max * b.total)}{t.open ? '+' : ''}</span>
            </div>
          ))}
        </div>
        <p className="msw-note">Compare your BOQ with our published packages. Full details are on our <a href="/services/pricing/">pricing page</a>.</p>
      </section>

      {/* 06 */}
      <section className="msw-boq-sec">
        <Head n={6} title="Notes and specifications" sub="Grades, scope and exclusions" />
        <table className="msw-boq-table">
          <tbody>
            {SPECS.map(([k, v]) => (<tr key={k}><td><strong>{k}</strong></td><td>{v}</td></tr>))}
            <tr><td><strong>Duration</strong></td><td>About {b.months} months for the grey structure</td></tr>
          </tbody>
        </table>
        <p className="msw-note"><strong>Not included unless you add them:</strong></p>
        <ul className="msw-boq-list">{EXCLUSIONS.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="msw-note">
          This is an estimate based on the quantities and rates in your BOQ, not a quote. Your fixed, itemised quote comes within
          24 hours of a free site visit.
        </p>
      </section>

      <div className="msw-boq-actions">
        <button type="button" className="msw-btn msw-btn-alt" onClick={() => window.print()}>Print or save as PDF</button>
        <a className="msw-btn" href={waHref} target="_blank" rel="noopener">Send this BOQ on WhatsApp</a>
      </div>
    </div>
  );
}
