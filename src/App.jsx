import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabaseClient';

// --- Helpers ---
const fmtUsd = (n) => {
  const v = Number(n) || 0;
  if (v >= 1000) return '$' + Math.round(v / 1000) + 'k';
  return '$' + Math.round(v);
};
const scoreClass = (s) => (s >= 75 ? 'high' : s >= 60 ? 'mid' : 'low');
const riskPill = (risk) => (risk === 'ok' ? 'ok' : risk === 'warn' ? 'warn' : risk === 'danger' ? 'bad' : '');
const ageStr = (detected_at) => {
  if (!detected_at) return '';
  const mins = Math.round((Date.now() - new Date(detected_at).getTime()) / 60000);
  if (mins < 60) return mins + 'm';
  const h = Math.round(mins / 60);
  return h < 24 ? h + 'h' : Math.round(h / 24) + 'd';
};

// --- Candidate card ---
function Card({ c, onClick }) {
  const chg = Number(c.entry_chg_1h) || 0;
  return (
    <div className="card" onClick={() => onClick(c)}>
      <div className="card-top">
        <div className={'score ' + scoreClass(c.entry_score)}>
          <span className="n">{c.entry_score}</span>
          <span className="l">score</span>
        </div>
        <div className="card-info">
          <div className="card-title">
            <span className="sym">${c.symbol || '?'}</span>
            <span className="nm">{c.name || ''}</span>
          </div>
          <div className="stats-row">
            <span>{ageStr(c.detected_at)}</span>
            <span>liq {fmtUsd(c.entry_liq_usd)}</span>
            <span>vol1h {fmtUsd(c.entry_vol_h1)}</span>
            <span className={chg >= 0 ? 'up' : 'down'}>{chg >= 0 ? '+' : ''}{Math.round(chg)}%</span>
          </div>
        </div>
      </div>
      <div className="pills">
        {c.lp_locked_pct != null && (
          <span className={'pill ' + (c.lp_locked_pct >= 100 ? 'ok' : c.lp_locked_pct >= 50 ? 'warn' : 'bad')}>
            LP {Math.round(c.lp_locked_pct)}%
          </span>
        )}
        {c.top_holder_pct != null && <span className="pill">top {Math.round(c.top_holder_pct)}%</span>}
        {c.risk && <span className={'pill ' + riskPill(c.risk)}>{c.risk === 'ok' ? 'seguro' : c.risk === 'warn' ? 'vigilar' : c.risk}</span>}
        {c.is_pumpfun && <span className="pill">pump.fun</span>}
      </div>
    </div>
  );
}

// --- Detail modal ---
function Detail({ c, onClose }) {
  if (!c) return null;
  const chg = Number(c.entry_chg_1h) || 0;
  const b = c.breakdown || {};
  const bars = [
    ['rotación', b.rotacion],
    ['presión compra', b.presionCompra],
    ['actividad', b.actividad],
    ['momentum fresco', b.momentumFresco],
    ['liquidez', b.liquidez],
  ];
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-handle" />
        <div className="card-top">
          <div className={'score ' + scoreClass(c.entry_score)}>
            <span className="n">{c.entry_score}</span>
            <span className="l">score</span>
          </div>
          <div className="card-info">
            <div className="card-title"><span className="sym" style={{ fontSize: 18 }}>${c.symbol}</span></div>
            <div className="nm" style={{ color: 'var(--text-2)', fontSize: 13 }}>{c.name}</div>
          </div>
        </div>

        <div className="grid2">
          <div className="metric"><div className="k">Precio entrada</div><div className="v">${c.entry_price}</div></div>
          <div className="metric"><div className="k">Cambio 1h</div><div className="v" style={{ color: chg >= 0 ? 'var(--green)' : 'var(--red)' }}>{chg >= 0 ? '+' : ''}{Math.round(chg)}%</div></div>
          <div className="metric"><div className="k">Liquidez</div><div className="v">{fmtUsd(c.entry_liq_usd)}</div></div>
          <div className="metric"><div className="k">Volumen 1h</div><div className="v">{fmtUsd(c.entry_vol_h1)}</div></div>
        </div>

        {c.peak_gain_pct != null && (
          <div style={{ background: 'var(--green-bg)', borderRadius: 12, padding: 14, textAlign: 'center', margin: '4px 0 4px' }}>
            <div style={{ fontSize: 11, color: 'var(--green)' }}>Máximo alcanzado desde la detección</div>
            <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--green)', fontFamily: 'var(--mono)', marginTop: 2 }}>
              {c.peak_gain_pct > 0 ? '+' : ''}{Math.round(c.peak_gain_pct)}%
            </div>
            {c.peak_price && <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>pico ${c.peak_price}</div>}
          </div>
        )}

        {bars.some(([, v]) => v != null) && (
          <>
            <div className="section-label">Desglose del score</div>
            {bars.map(([label, v]) => (
              <div className="bar-row" key={label}>
                <span className="lbl">{label}</span>
                <div className="bar-track"><div className="bar-fill" style={{ width: Math.round((v || 0) * 100) + '%' }} /></div>
              </div>
            ))}
          </>
        )}

        <div className="section-label">Seguridad on-chain</div>
        <div className="sec-box">
          <div className="sec-row"><span className="k">LP bloqueado</span><span>{c.lp_locked_pct != null ? Math.round(c.lp_locked_pct) + '%' : '—'}</span></div>
          <div className="sec-row"><span className="k">Top holder</span><span>{c.top_holder_pct != null ? Math.round(c.top_holder_pct) + '%' : '—'}</span></div>
          <div className="sec-row"><span className="k">Riesgo</span><span>{c.risk || '—'}</span></div>
          {c.outcome && <div className="sec-row"><span className="k">Resultado backtest</span><span>{c.outcome}{c.max_gain_pct != null ? ` (${c.max_gain_pct > 0 ? '+' : ''}${c.max_gain_pct}%)` : ''}</span></div>}
        </div>

        {c.pumpfun_url && <a className="btn primary" href={c.pumpfun_url} target="_blank" rel="noreferrer"><i className="ti ti-external-link" /> Abrir en pump.fun</a>}
        {c.dex_url && <a className="btn secondary" href={c.dex_url} target="_blank" rel="noreferrer"><i className="ti ti-chart-candle" /> Ver gráfico en DexScreener</a>}
      </div>
    </div>
  );
}

// --- Feed / Alerts (shared list) ---
function FeedScreen({ onSelect, alertsOnly }) {
  const [rows, setRows] = useState(null);
  const [minScore, setMinScore] = useState(alertsOnly ? 0 : 45);

  const load = useCallback(async () => {
    let q = supabase.from('candidates').select('*').order('detected_at', { ascending: false }).limit(60);
    if (alertsOnly) q = q.eq('alerted', true);
    const { data, error } = await q;
    if (error) { console.error(error); setRows([]); return; }
    setRows(data || []);
  }, [alertsOnly]);

  useEffect(() => {
    load();
    const id = setInterval(load, 30000); // refresco cada 30s
    return () => clearInterval(id);
  }, [load]);

  const filtered = (rows || []).filter((r) => (r.entry_score || 0) >= minScore);

  return (
    <>
      {!alertsOnly && (
        <div className="filter-bar">
          {[0, 45, 60, 75].map((s) => (
            <button key={s} className={'chip' + (minScore === s ? ' active' : '')} onClick={() => setMinScore(s)}>
              {s === 0 ? 'Todos' : '≥ ' + s}
            </button>
          ))}
        </div>
      )}
      <div className="content">
        {rows === null && <div className="empty"><i className="ti ti-loader" />Cargando…</div>}
        {rows !== null && filtered.length === 0 && (
          <div className="empty"><i className="ti ti-search" />{alertsOnly ? 'Aún no hay alertas registradas.' : 'No hay candidatos que superen el filtro.'}</div>
        )}
        {filtered.map((c) => <Card key={c.mint} c={c} onClick={onSelect} />)}
      </div>
    </>
  );
}

// --- Stats screen ---
function StatsScreen() {
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      const { data: rows, error } = await supabase
        .from('candidates')
        .select('entry_score, outcome')
        .not('outcome', 'is', null);
      if (error) { console.error(error); setData([]); return; }
      setData(rows || []);
    })();
  }, []);

  if (data === null) return <div className="content"><div className="empty"><i className="ti ti-loader" />Cargando…</div></div>;
  if (data.length === 0) return <div className="content"><div className="empty"><i className="ti ti-chart-bar" />Aún no hay candidatos evaluados.<br />Corre el backtest tras 24h.</div></div>;

  const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0);
  const bucketOf = (s) => (s >= 75 ? '75+' : s >= 60 ? '60-74' : '45-59');
  const buckets = { '75+': [], '60-74': [], '45-59': [] };
  data.forEach((r) => buckets[bucketOf(r.entry_score)]?.push(r));

  const rugAll = data.filter((r) => r.outcome === 'rug').length;
  const pumpAll = data.filter((r) => r.outcome === 'pump').length;

  const Bucket = ({ name, arr }) => {
    const rug = arr.filter((r) => r.outcome === 'rug').length;
    const pump = arr.filter((r) => r.outcome === 'pump').length;
    const color = name === '75+' ? 'var(--green)' : name === '60-74' ? 'var(--amber)' : 'var(--text-2)';
    return (
      <div className="bucket">
        <div className="bucket-head"><span className="name" style={{ color }}>score {name}</span><span className="n">n={arr.length}</span></div>
        <div className="mini-row"><span className="lbl">rug</span><div className="bar-track"><div className="bar-fill" style={{ width: pct(rug, arr.length) + '%', background: 'var(--red)' }} /></div><span className="val">{pct(rug, arr.length)}%</span></div>
        <div className="mini-row"><span className="lbl">pump</span><div className="bar-track"><div className="bar-fill" style={{ width: pct(pump, arr.length) + '%' }} /></div><span className="val">{pct(pump, arr.length)}%</span></div>
      </div>
    );
  };

  return (
    <div className="content">
      <div className="metric-3">
        <div className="metric"><div className="k">Evaluados</div><div className="v">{data.length}</div></div>
        <div className="metric"><div className="k">Rug</div><div className="v" style={{ color: 'var(--red)' }}>{pct(rugAll, data.length)}%</div></div>
        <div className="metric"><div className="k">Pump</div><div className="v" style={{ color: 'var(--green)' }}>{pct(pumpAll, data.length)}%</div></div>
      </div>
      <div className="note">Por bucket de score — a más score, debería haber menos rug y más pump.</div>
      <Bucket name="75+" arr={buckets['75+']} />
      <Bucket name="60-74" arr={buckets['60-74']} />
      <Bucket name="45-59" arr={buckets['45-59']} />
    </div>
  );
}

// --- Settings screen ---
function SettingsScreen() {
  return (
    <div className="content">
      <div className="setting"><div className="k">Umbral de alerta</div><div className="d">Se configura en config.js (minScore) y se despliega por GitHub Actions. Ahora mismo: score ≥ 75.</div></div>
      <div className="setting"><div className="k">Frecuencia de escaneo</div><div className="d">Cada ~5 min vía GitHub Actions (best-effort).</div></div>
      <div className="setting"><div className="k">Fuente de datos</div><div className="d">Supabase (solo lectura desde esta app). El screener escribe con la service_role en el servidor.</div></div>
      <div className="note">Esta app solo lee y muestra los datos. Los ajustes del motor se cambian en el código del screener. Recuerda: un score alto es un candidato para verificar, no una señal de compra.</div>
    </div>
  );
}

// --- App shell ---
const TABS = [
  { id: 'feed', label: 'Feed', icon: 'ti-flame' },
  { id: 'alerts', label: 'Alertas', icon: 'ti-bell' },
  { id: 'stats', label: 'Stats', icon: 'ti-chart-bar' },
  { id: 'settings', label: 'Ajustes', icon: 'ti-settings' },
];

export default function App() {
  const [tab, setTab] = useState('feed');
  const [selected, setSelected] = useState(null);

  const titles = { feed: 'Screener', alerts: 'Alertas', stats: 'Estadísticas', settings: 'Ajustes' };

  return (
    <div className="app">
      <div className="header">
        <div className="header-row">
          <div>
            <h1>{titles[tab]}</h1>
            {tab === 'feed' && <div className="header-sub">Solana · candidatos para verificar</div>}
          </div>
          {tab === 'feed' && <span className="live-dot"><span className="dot" />en vivo</span>}
        </div>
      </div>

      {tab === 'feed' && <FeedScreen onSelect={setSelected} />}
      {tab === 'alerts' && <FeedScreen onSelect={setSelected} alertsOnly />}
      {tab === 'stats' && <StatsScreen />}
      {tab === 'settings' && <SettingsScreen />}

      <Detail c={selected} onClose={() => setSelected(null)} />

      <nav className="nav">
        {TABS.map((t) => (
          <button key={t.id} className={'nav-item' + (tab === t.id ? ' active' : '')} onClick={() => { setTab(t.id); setSelected(null); }}>
            <i className={'ti ' + t.icon} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
