import { useState } from 'react';
import { RATES_DATE, WHATSAPP } from './rates.js';
import {
  PLOTS, STOREYS, TYPES, GRADES, UNITS, ROW_GROUPS, buildBoq, priceBoq, compareGrades, rowsFromPriced, rowAmount, num,
  RATE_MIN, RATE_MAX, BOQ_PRICES_DATE, SPECS, EXCLUSIONS,
} from './boq-data.js';

// Same number style as our BOQ sheets: 6,541,725
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const rs = (n) => `Rs ${fmt(n)}`;
const words = (n) => (n >= 1e7 ? `${(n / 1e7).toFixed(2)} crore` : `${(n / 1e5).toFixed(1)} lakh`);

// The visitor's own item prices, kept on this device so they come back on the next visit.
const STORE_KEY = 'msc-boq-prices';
function loadPrices() {
  try {
    const p = JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}');
    return p && typeof p === 'object' ? p : {};
  } catch { return {}; }
}
function storePrices(p) {
  try {
    if (Object.keys(p).length) window.localStorage.setItem(STORE_KEY, JSON.stringify(p));
    else window.localStorage.removeItem(STORE_KEY);
  } catch { /* private mode: prices still work for this visit */ }
}

function Select({ id, label, value, onChange, options }) {
  return (
    <div className="msw-boq-field">
      <label className="msw-label" htmlFor={id}>{label}</label>
      <select id={id} className="msw-input msw-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.label || o.name}</option>
        ))}
      </select>
    </div>
  );
}

export default function BoqCalculator() {
  const [plotId, setPlotId] = useState('5m');
  const [storeyId, setStoreyId] = useState('double');
  const [typeId, setTypeId] = useState('grey');
  const [gradeId, setGradeId] = useState('standard');
  const [rate, setRateRaw] = useState('');
  const [prices, setPrices] = useState(loadPrices);

  const b = buildBoq(plotId, storeyId, typeId);
  const priced = priceBoq(b, gradeId, rate);
  const [rows, setRows] = useState(() => (priced.ok ? rowsFromPriced(priced, prices) : []));
  const [overhead, setOverhead] = useState('0');
  const [profit, setProfit] = useState('0');

  // A new plot, storey, type, grade or valid rate rebuilds the rows straight away, keeping the visitor's
  // own item prices. An invalid rate keeps the rows as they are.
  const rebuild = (pl, st, ty, gr, rt, pr = prices) => {
    const p2 = priceBoq(buildBoq(pl, st, ty), gr, rt);
    if (p2.ok) setRows(rowsFromPriced(p2, pr));
  };
  const setPlot = (v) => { setPlotId(v); rebuild(v, storeyId, typeId, gradeId, rate); };
  const setStorey = (v) => { setStoreyId(v); rebuild(plotId, v, typeId, gradeId, rate); };
  const setType = (v) => { setTypeId(v); rebuild(plotId, storeyId, v, gradeId, rate); };
  const setGrade = (v) => { setGradeId(v); rebuild(plotId, storeyId, typeId, v, rate); };
  const setRate = (v) => { setRateRaw(v); rebuild(plotId, storeyId, typeId, gradeId, v); };
  const savePrices = (p) => { setPrices(p); storePrices(p); };
  const resetRows = () => rebuild(plotId, storeyId, typeId, gradeId, rate);
  const resetPrices = () => { savePrices({}); rebuild(plotId, storeyId, typeId, gradeId, rate, {}); };

  const update = (id, patch) => setRows((rs0) => rs0.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id) => setRows((rs0) => rs0.filter((r) => r.id !== id));
  const add = (group) => setRows((rs0) => {
    const id = rs0.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    const row = { id, group, name: '', unit: group === 'B' ? 'Sft' : 'No', qty: '', rate: '' };
    const last = rs0.map((r) => r.group).lastIndexOf(group);
    const at = last >= 0 ? last + 1 : rs0.length;
    return [...rs0.slice(0, at), row, ...rs0.slice(at)];
  });

  // Changing the rate of a BOQ item saves it as the visitor's own price for that item.
  const setRowRate = (r, v) => {
    if (!r.key) { update(r.id, { rate: v }); return; }
    const own = v.trim() !== '' && v !== String(r.baseRate);
    update(r.id, { rate: v, custom: own });
    const next = { ...prices };
    if (own && num(v) !== null) next[r.key] = Number(v); else delete next[r.key];
    savePrices(next);
  };
  const restoreRow = (r) => {
    update(r.id, { rate: String(r.baseRate), custom: false });
    const next = { ...prices };
    delete next[r.key];
    savePrices(next);
  };

  const groupTotal = (code) => rows.filter((r) => r.group === code).reduce((s, r) => s + rowAmount(r), 0);
  const subtotal = rows.reduce((s, r) => s + rowAmount(r), 0);
  const ohPct = num(overhead) ?? 0;
  const prPct = num(profit) ?? 0;
  const ohAmt = Math.round((subtotal * ohPct) / 100);
  const prAmt = Math.round((subtotal * prPct) / 100);
  const grand = subtotal + ohAmt + prAmt;
  const perSft = grand / b.total;
  const hasRows = rows.length > 0;
  const ownCount = Object.keys(prices).length;

  const basisLabel = rate.trim() === '' || !priced.ok ? GRADES.find((g) => g.id === gradeId).name : 'Custom rate';
  const totalLabel = `${basisLabel}${ownCount ? ' with your prices' : ''} - This BOQ`;

  const published = b.type.rate;
  const rateHint = published
    ? `Optional. Leave it empty to price by grade, or type your own rate to make the BOQ add up to it. Our published ${published.name.toLowerCase()} rate is Rs ${fmt(published.min)} to ${fmt(published.max)}${published.open ? '+' : ''} per sq ft (${RATES_DATE}).`
    : 'Optional. Full furnished finishing is quoted after a site visit, so the grade prices the grey structure only. Type a rate per sq ft to include finishing.';

  const summary = `${b.plot.label}, ${b.storey.label}, ${b.type.name}, ${fmt(b.total)} sq ft covered, ${basisLabel}`;
  const message = hasRows
    ? `Hello, I made a BOQ with your generator: ${summary}. Total ${rs(grand)} (Rs ${fmt(perSft)} per sq ft, ${rows.length} items). I'd like a free site visit and an exact quote.`
    : `Hello, I used the BOQ generator: ${summary}. I'd like a free site visit and an exact quote.`;
  const waHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;

  const compare = compareGrades(b);
  const gradeMode = priced.ok && priced.mode === 'grade';
  const thisMatches = gradeMode && compare.some((c) => c.id === gradeId && c.total === grand);
  const floorsLine = b.floors.map((f) => `${f.name} ${fmt(f.area)}`).join(' + ');
  const fullQuote = priced.ok && priced.finishing && priced.finishing.quote;

  return (
    <div className="msw-card msw-boq">
      <h2 className="msw-title">Your BOQ</h2>
      <p className="msw-note">Choose plot size, storeys, project type and grade. Then change the price of any item to match your own quotes; your prices stay when you change the other options.</p>

      <div className="msw-boq-form">
        <Select id="boq-plot" label="Plot size" value={plotId} onChange={setPlot} options={PLOTS} />
        <Select id="boq-storey" label="Storeys" value={storeyId} onChange={setStorey} options={STOREYS} />
        <Select id="boq-type" label="Project type" value={typeId} onChange={setType} options={TYPES} />
        <Select id="boq-grade" label="Grade" value={gradeId} onChange={setGrade} options={GRADES} />
        <div className="msw-boq-field">
          <label className="msw-label" htmlFor="boq-rate">Your rate (Rs per sq ft)</label>
          <input id="boq-rate" className="msw-input" type="number" inputMode="numeric" min={RATE_MIN} max={RATE_MAX} step="50"
            placeholder="Optional" value={rate} aria-describedby="boq-rate-hint" aria-invalid={!priced.ok}
            onInput={(e) => setRate(e.target.value)} />
        </div>
      </div>
      <p id="boq-rate-hint" className="msw-note">{rateHint} Changing these options rebuilds the quantities; your own item prices are kept.</p>
      {!priced.ok && <p className="msw-error" role="alert">{priced.error}</p>}

      <div className="msw-boq-meta">
        <div><span>Plot Size</span><strong>{b.plot.label}</strong></div>
        <div><span>Covered Area</span><strong>{fmt(b.total)} Sq. Ft.</strong></div>
        <div><span>Storeys</span><strong>{b.storey.label}</strong></div>
        <div><span>Scope</span><strong>{b.type.name}</strong></div>
        <div><span>Rates Basis</span><strong>{BOQ_PRICES_DATE}</strong></div>
        <div><span>Grade</span><strong>{basisLabel}</strong></div>
      </div>
      <p className="msw-note msw-boq-floors">
        Covered area: {floorsLine} = {fmt(b.total)} sq ft (full plot per floor). If your drawings differ, edit the quantities below; see{' '}
        <a href="/guides/marla-to-square-feet-and-covered-area-in-lahore/">Marla to sq ft and covered area</a>.
      </p>

      <div className="msw-boq-total" aria-live="polite">
        {hasRows ? (
          <>
            <span className="msw-result-label">TOTAL COST ({totalLabel})</span>
            <span className="msw-result-value">{rs(grand)}</span>
            <span className="msw-result-label">About {words(grand)} · Cost per Sq. Ft. Rs {fmt(perSft)}</span>
          </>
        ) : (
          <span className="msw-result-label">Enter a valid rate, or clear the rate box to price by grade.</span>
        )}
      </div>

      {hasRows && (
        <section className="msw-boq-sec">
          <div className="msw-boq-prices">
            <p className="msw-note">
              <strong>Your prices:</strong>{' '}
              {ownCount
                ? `you have changed ${ownCount} item price${ownCount > 1 ? 's' : ''} (highlighted). They are saved on this device and stay when you change plot, storeys, type or grade.`
                : `every rate below is editable. Type your own price for any item and the BOQ updates at once. Market prices are Lahore, ${BOQ_PRICES_DATE}.`}
            </p>
            {ownCount > 0 && <button type="button" className="msw-add msw-reset" onClick={resetPrices}>Reset all to market prices</button>}
          </div>

          {ROW_GROUPS.map((g) => {
            const gr = rows.filter((r) => r.group === g.code);
            if (g.code === 'B' && gr.length === 0 && b.type.id === 'grey') return null;
            return (
              <div key={g.code} className="msw-boq-group" data-group={g.code}>
                <div className="msw-boq-group-head"><span>{g.code}</span> {g.name}</div>
                <div className="msw-boq-scroll">
                  <table className="msw-boq-table msw-boq-edit">
                    <thead><tr><th>Item</th><th className="r">Quantity</th><th>Unit</th><th className="r">Rate (Rs)</th><th className="r">Amount (Rs)</th><th><span className="msw-sr">Actions</span></th></tr></thead>
                    <tbody>
                      {gr.map((r) => {
                        const label = r.name || 'new item';
                        return (
                          <tr key={r.id} className={r.custom ? 'msw-custom' : undefined}>
                            <td><input className="msw-cell msw-cell-name" type="text" value={r.name} placeholder="Item description"
                              aria-label="Item" onInput={(e) => update(r.id, { name: e.target.value })} /></td>
                            <td className="r"><input className="msw-cell msw-cell-num" type="number" inputMode="decimal" min="0" step="any" value={r.qty}
                              aria-label={`Quantity for ${label}`} aria-invalid={r.qty !== '' && num(r.qty) === null}
                              onInput={(e) => update(r.id, { qty: e.target.value })} /></td>
                            <td><select className="msw-cell msw-cell-unit" value={r.unit} aria-label={`Unit for ${label}`}
                              onChange={(e) => update(r.id, { unit: e.target.value })}>
                              {(UNITS.includes(r.unit) ? UNITS : [r.unit, ...UNITS]).map((u) => <option key={u} value={u}>{u}</option>)}
                            </select></td>
                            <td className="r"><input className="msw-cell msw-cell-num msw-cell-rate" type="number" inputMode="decimal" min="0" step="any" value={r.rate}
                              aria-label={`Rate for ${label}`} aria-invalid={r.rate !== '' && num(r.rate) === null}
                              title={r.custom ? `Your price. Market price: Rs ${fmt(r.baseRate)}` : undefined}
                              onInput={(e) => setRowRate(r, e.target.value)} /></td>
                            <td className="r nw msw-amt">{fmt(rowAmount(r))}</td>
                            <td className="nw">
                              {r.custom && <button type="button" className="msw-del msw-undo" aria-label={`Back to market price for ${label}`}
                                title={`Back to market price (Rs ${fmt(r.baseRate)})`} onClick={() => restoreRow(r)}>↺</button>}
                              <button type="button" className="msw-del" aria-label={`Delete ${label}`} onClick={() => remove(r.id)}>×</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot><tr><td colSpan={4}>Subtotal - {g.code}: {g.name}</td><td className="r nw">{fmt(groupTotal(g.code))}</td><td /></tr></tfoot>
                  </table>
                </div>
                <button type="button" className="msw-add" onClick={() => add(g.code)}>+ Add item to {g.name}</button>
              </div>
            );
          })}
          {fullQuote && (
            <p className="msw-note">Full furnished finishing (tiles, paint, woodwork, fittings, furniture) is quoted after a site visit. Add your own items under B, or type a rate per sq ft above.</p>
          )}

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
              {ROW_GROUPS.map((g) => ({ ...g, amount: groupTotal(g.code) })).filter((g) => g.amount > 0).map((g) => (
                <tr key={g.code}><td>Subtotal - {g.code}: {g.name}</td><td className="r">{fmt(g.amount)}</td></tr>
              ))}
              {ohAmt > 0 && <tr><td>Overhead ({ohPct}%)</td><td className="r">{fmt(ohAmt)}</td></tr>}
              {prAmt > 0 && <tr><td>Profit ({prPct}%)</td><td className="r">{fmt(prAmt)}</td></tr>}
            </tbody>
            <tfoot>
              <tr><td>TOTAL COST ({totalLabel})</td><td className="r">{fmt(grand)}</td></tr>
              <tr><td>Cost per Sq. Ft.</td><td className="r">{fmt(perSft)}</td></tr>
            </tfoot>
          </table>
          <p className="msw-note">
            Overhead and profit are worked out on the subtotal. Leave them at 0 if your contractor&rsquo;s rates already include them.
          </p>
          <button type="button" className="msw-add msw-reset" onClick={resetRows} disabled={!priced.ok}>Undo row edits (keeps your prices)</button>
        </section>
      )}

      <section className="msw-boq-sec">
        <div className="msw-boq-group-head">Package comparison</div>
        <div className="msw-boq-scroll">
          <table className="msw-boq-table msw-boq-compare">
            <thead><tr><th>Grade</th><th className="r">Rate / Sft</th><th className="r">Covered Area</th><th className="r">Total Cost</th><th>Notes</th></tr></thead>
            <tbody>
              {compare.map((c) => {
                const on = gradeMode && c.id === gradeId;
                return (
                  <tr key={c.id} className={on ? 'is-on' : undefined}>
                    <td>{c.name}{on && thisMatches ? ' (This BOQ)' : ''}</td>
                    <td className="r">{fmt(c.perSft)}</td>
                    <td className="r">{fmt(b.total)}</td>
                    <td className="r">{fmt(c.total)}</td>
                    <td>{c.note}</td>
                  </tr>
                );
              })}
              {hasRows && !thisMatches && (
                <tr className="is-on">
                  <td>Your BOQ</td>
                  <td className="r">{fmt(perSft)}</td>
                  <td className="r">{fmt(b.total)}</td>
                  <td className="r">{fmt(grand)}</td>
                  <td>{rate.trim() !== '' && priced.ok ? `Your rate of Rs ${fmt(priced.rate)} / sft` : ''}{ownCount ? `${rate.trim() !== '' && priced.ok ? ', ' : ''}with your own prices` : ''}{!ownCount && !(rate.trim() !== '' && priced.ok) ? 'With your edits' : ''}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="msw-note">
          {fullQuote ? 'Grey structure only; full furnished finishing is quoted separately. ' : ''}
          Our fixed package rates are on the <a href="/services/pricing/">pricing page</a>.
        </p>
      </section>

      <section className="msw-boq-sec">
        <div className="msw-boq-group-head">Notes and specifications</div>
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
