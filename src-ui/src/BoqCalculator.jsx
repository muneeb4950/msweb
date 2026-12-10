import { useState } from 'react';
import { RATES_DATE, SCOPES, WHATSAPP } from './rates.js';
import { PLOTS, STOREYS, TYPES, buildBoq, BOQ_PRICES_DATE, SPECS, EXCLUSIONS } from './boq-data.js';

// Pakistani digit grouping: 38,04,000
const pk = (n) => Math.round(n).toLocaleString('en-IN');
const rs = (n) => `Rs ${pk(n)}`;
const words = (n) => (n >= 1e7 ? `${(n / 1e7).toFixed(2)} crore` : `${(n / 1e5).toFixed(1)} lakh`);
const qtyText = (q) => (Number.isInteger(q) ? pk(q) : q.toFixed(1));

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

function Head({ n, title, sub, right }) {
  return (
    <div className="msw-boq-head">
      <span className="msw-boq-num">{String(n).padStart(2, '0')}</span>
      <div className="msw-boq-head-txt">
        <h3>{title}</h3>
        {sub && <p>{sub}</p>}
      </div>
      {right && <span className="msw-boq-head-right">{right}</span>}
    </div>
  );
}

export default function BoqCalculator() {
  const [plotId, setPlot] = useState('5m');
  const [storeyId, setStorey] = useState('double');
  const [typeId, setType] = useState('grey');
  const b = buildBoq(plotId, storeyId, typeId);
  const f = b.finishing;

  const totalLow = b.grey + (f && !f.quote ? f.low : 0);
  const totalHigh = b.grey + (f && !f.quote ? f.high : 0);
  const isRange = f && !f.quote;
  const mid = isRange ? (totalLow + totalHigh) / 2 : b.grey;

  const parts = b.groups.map((g) => ({ name: `${g.code} ${g.name}`, low: g.total, high: g.total }));
  if (isRange) parts.push({ name: 'B Finishing package', low: f.low, high: f.high });
  const share = (p) => `${Math.round((((p.low + p.high) / 2) / mid) * 100)}%`;

  const totalText = isRange
    ? `${rs(totalLow)} to ${rs(totalHigh)}${f.open ? '+' : ''}`
    : rs(b.grey);
  const summary = `${b.plot.name}, ${b.storey.name}, ${b.type.name}, about ${pk(b.total)} sq ft covered`;
  const message = `Hello, I used the BOQ calculator: ${summary}. Estimate ${totalText}${f && f.quote ? ' for grey structure, finishing to be quoted' : ''}. I'd like a free site visit and an exact quote.`;
  const waHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`;

  const tiers = ['grey', 'standard', 'premium'].map((id) => SCOPES.find((s) => s.id === id));
  const selectedScope = b.type.rate ? b.type.rate.id : null;

  return (
    <div className="msw-card msw-boq">
      <h2 className="msw-title">BOQ calculator</h2>
      <p className="msw-note">Choose your plot, storeys and project type. The BOQ below updates as you change them.</p>

      <div className="msw-boq-form">
        <Select id="boq-plot" label="Plot size" value={plotId} onChange={setPlot} options={PLOTS} />
        <Select id="boq-storey" label="Storeys" value={storeyId} onChange={setStorey} options={STOREYS} />
        <Select id="boq-type" label="Project type" value={typeId} onChange={setType} options={TYPES} />
      </div>

      <div className="msw-boq-meta">
        <div><span>Plot</span><strong>{b.plot.name}</strong></div>
        <div><span>Covered area</span><strong>{pk(b.total)} sft</strong></div>
        <div><span>Storeys</span><strong>{b.storey.name}</strong></div>
        <div><span>Scope</span><strong>{b.type.name}</strong></div>
      </div>

      <div className="msw-boq-total" aria-live="polite">
        <span className="msw-result-label">Estimated total{f && f.quote ? ' (grey structure part)' : ''}</span>
        <span className="msw-result-value">{totalText}</span>
        <span className="msw-result-label">
          About {isRange ? `${words(totalLow)} to ${words(totalHigh)}` : words(b.grey)}
          {' '}· {rs(Math.round(mid / b.total))} per sft{isRange ? ' at the midpoint' : ''}
        </span>
      </div>

      {/* 01 */}
      <section className="msw-boq-sec">
        <Head n={1} title="Cost summary" sub="Part-wise totals and share of cost" />
        <table className="msw-boq-table">
          <thead><tr><th>Part</th><th className="r">Amount</th><th className="r">Share</th></tr></thead>
          <tbody>
            {parts.map((p) => (
              <tr key={p.name}>
                <td>{p.name}</td>
                <td className="r">{p.low === p.high ? rs(p.low) : `${rs(p.low)} to ${rs(p.high)}`}</td>
                <td className="r">{share(p)}</td>
              </tr>
            ))}
            {f && f.quote && (
              <tr><td>B Finishing and furnishing</td><td className="r">Quote on request</td><td className="r"></td></tr>
            )}
          </tbody>
          <tfoot><tr><td>Total</td><td className="r">{totalText}</td><td className="r">{f && f.quote ? '' : '100%'}</td></tr></tfoot>
        </table>
        {isRange && <p className="msw-note">Shares use the middle of the finishing range.</p>}
      </section>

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
          Based on about 90% of plot area per floor. Your own design may cover more or less; see{' '}
          <a href="/guides/marla-to-square-feet-and-covered-area-in-lahore/">Marla to sq ft and covered area</a>.
        </p>
      </section>

      {/* 03 */}
      <section className="msw-boq-sec">
        <Head n={3} title="Material summary" sub="Bricks, cement, steel, sand and crush" />
        <div className="msw-boq-mats">
          {b.groups[0].items.map((it) => (
            <div key={it.name}><strong>{qtyText(it.qty)}</strong><span>{it.unit === 'No' ? '' : `${it.unit} `}{it.name}</span></div>
          ))}
        </div>
      </section>

      {/* 04 + 05 */}
      <section className="msw-boq-sec">
        <Head n={4} title="Detailed quantities, rate and amount" sub={`Grey structure, item by item, at ${BOQ_PRICES_DATE} market rates`} />
        {b.groups.map((g) => (
          <div key={g.code} className="msw-boq-group">
            <div className="msw-boq-group-head"><span>{g.code}</span> {g.name}<strong>{rs(g.total)}</strong></div>
            <div className="msw-boq-scroll">
              <table className="msw-boq-table">
                <thead><tr><th>Item</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Amount</th></tr></thead>
                <tbody>
                  {g.items.map((it) => (
                    <tr key={it.name}>
                      <td>{it.name}</td>
                      <td className="r nw">{qtyText(it.qty)} {it.unit}</td>
                      <td className="r">{pk(it.rate)}</td>
                      <td className="r">{pk(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {isRange && (
          <div className="msw-boq-group">
            <div className="msw-boq-group-head"><span>B</span> Finishing package<strong>{rs(f.low)} to {rs(f.high)}{f.open ? '+' : ''}</strong></div>
            <p className="msw-note">{f.covers} Finishing is itemised after the site visit, once tiles, fittings and woodwork are chosen.</p>
          </div>
        )}
        {f && f.quote && (
          <div className="msw-boq-group">
            <div className="msw-boq-group-head"><span>B</span> Finishing and furnishing<strong>Quote on request</strong></div>
            <p className="msw-note">Full furnished work depends on the furniture, fittings and appliances you choose, so we price it after the site visit.</p>
          </div>
        )}
      </section>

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
        <p className="msw-note">
          The item-wise BOQ shows what the work costs for this exact size. Per-sft cost is higher on small houses and
          lower on large ones, because the gate, bore and monthly site costs are spread over less or more area.
          Full rate details are on our <a href="/services/pricing/">pricing page</a>.
        </p>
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
        <p className="msw-note"><strong>Not included:</strong></p>
        <ul className="msw-boq-list">{EXCLUSIONS.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="msw-note">
          This is a planning estimate, not a quote. Unit prices are {BOQ_PRICES_DATE} Lahore market rates and move with the
          market. Your fixed, itemised quote comes within 24 hours of a free site visit.
        </p>
      </section>

      <div className="msw-boq-actions">
        <button type="button" className="msw-btn msw-btn-alt" onClick={() => window.print()}>Print or save as PDF</button>
        <a className="msw-btn" href={waHref} target="_blank" rel="noopener">Send this BOQ on WhatsApp</a>
      </div>
    </div>
  );
}
