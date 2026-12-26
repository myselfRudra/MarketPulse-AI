import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BarChart3, BrainCircuit, FileSpreadsheet, Package, Upload, TrendingUp, RefreshCw, Send, Sparkles } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from 'recharts';
import './styles.css';

const API = 'http://127.0.0.1:8000';
const rupee = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n || 0));

function App() {
  const [summary, setSummary] = useState(null);
  const [activePage, setActivePage] = useState('overview');
  const [products, setProducts] = useState([]);
  const [daily, setDaily] = useState([]);
  const [categories, setCategories] = useState([]);
  const [question, setQuestion] = useState('Which product generated the highest revenue?');
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadDashboard() {
    setLoading(true); setMessage('');
    try {
      const [s, p, d, c] = await Promise.all(['summary','products','daily-sales','categories'].map(x => fetch(`${API}/api/${x}`).then(r => { if (!r.ok) throw new Error('Backend request failed'); return r.json(); })));
      setSummary(s); setProducts(p); setDaily(d); setCategories(c);
    } catch (e) { setMessage('Could not connect to the backend. Start FastAPI on port 8000 and refresh.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadDashboard(); }, []);

  async function uploadFile(e) {
    const file = e.target.files?.[0]; if (!file) return;
    const form = new FormData(); form.append('file', file); setBusy(true); setMessage('Uploading and analysing your file…');
    try {
      const res = await fetch(`${API}/api/upload`, { method: 'POST', body: form }); const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');
      setMessage(`${data.message} ${data.rows_processed} rows processed.`); await loadDashboard();
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); e.target.value = ''; }
  }
  async function askQuestion(e) {
    e.preventDefault(); if (!question.trim()) return; setBusy(true); setAnswer(null);
    try { const res = await fetch(`${API}/api/ask`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({question}) }); const data = await res.json(); if (!res.ok) throw new Error(data.detail || 'Question failed'); setAnswer(data); }
    catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><BarChart3 size={22}/></div><div><strong>MarketPulse</strong><small>AI BUSINESS INTELLIGENCE</small></div></div>
      <div className="nav-label">WORKSPACE</div>
      <button
  className={`nav-item ${activePage === 'overview' ? 'active' : ''}`}
  onClick={() => setActivePage('overview')}
>
  <BarChart3 size={18}/> Overview
</button>

<button
  className={`nav-item ${activePage === 'sales' ? 'active' : ''}`}
  onClick={() => setActivePage('sales')}
>
  <FileSpreadsheet size={18}/> Sales analytics
</button>

<button
  className={`nav-item ${activePage === 'products' ? 'active' : ''}`}
  onClick={() => setActivePage('products')}
>
  <Package size={18}/> Products
</button>

<button
  className={`nav-item ${activePage === 'assistant' ? 'active' : ''}`}
  onClick={() => setActivePage('assistant')}
>
  <BrainCircuit size={18}/> AI assistant
</button>
      <div className="sidebar-note"><Sparkles size={17}/><strong>Make data useful.</strong><p>Turn everyday sales records into clearer business decisions.</p></div>
      <div className="sidebar-footer"><span className="status-dot"/> Demo workspace</div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div><div className="eyebrow">BUSINESS OVERVIEW</div><h1>Good morning 👋</h1><p>Here’s what’s happening with your sales.</p></div><div className="top-actions"><label className="upload-btn"><Upload size={17}/> {busy ? 'Working…' : 'Upload sales file'}<input type="file" accept=".csv,.xlsx,.xls" onChange={uploadFile} disabled={busy}/></label><button className="icon-btn" onClick={loadDashboard} title="Refresh"><RefreshCw size={17}/></button></div></header>
      {message && <div className="notice">{message}</div>}
{loading ? (
  <div className="loading">Loading your business data…</div>
) : summary && (
  <>
    {/* OVERVIEW */}
    <section className={`dashboard-section ${activePage === 'overview' ? 'spotlight' : 'dimmed'}`} id="overview">
      <h2 className="section-title">Business Overview</h2>
      <section className="metric-grid">
        <Metric title="Total revenue" value={rupee(summary.total_revenue)} note={`${summary.date_from} to ${summary.date_to}`} icon={<TrendingUp/>}/>
        <Metric title="Estimated profit" value={rupee(summary.total_profit)} note={`${summary.profit_margin}% profit margin`} icon={<BarChart3/>}/>
        <Metric title="Sales records" value={summary.total_orders.toLocaleString('en-IN')} note={`${summary.units_sold} units sold`} icon={<FileSpreadsheet/>}/>
        <Metric title="Products tracked" value={summary.products_count} note="Unique products in file" icon={<Package/>}/>
      </section>
    </section>

    {/* SALES ANALYTICS */}
    <section className={`dashboard-section ${activePage === 'sales' ? 'spotlight' : 'dimmed'}`} id="sales">
      <h2 className="section-title">Sales Analytics</h2>
      <section className="chart-grid">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div><h2>Revenue over time</h2><p>Daily recorded sales revenue</p></div>
            <span className="pill">Sales trend</span>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5b8def" stopOpacity={0.28}/>
                    <stop offset="100%" stopColor="#5b8def" stopOpacity={0.01}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#263449" vertical={false}/>
                <XAxis dataKey="day" tickFormatter={v => v.slice(5)} stroke="#8391a7"/>
                <YAxis stroke="#8391a7" tickFormatter={v => `₹${v}`}/>
                <Tooltip formatter={v => rupee(v)}/>
                <Area type="monotone" dataKey="revenue" stroke="#6c9cff" strokeWidth={3} fill="url(#revenueFill)"/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel chart-panel">
          <div className="panel-heading">
            <div><h2>Revenue by category</h2><p>Which categories contribute most?</p></div>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#263449" horizontal={false}/>
                <XAxis type="number" stroke="#8391a7" tickFormatter={v => `₹${v}`}/>
                <YAxis type="category" dataKey="category" width={90} stroke="#8391a7"/>
                <Tooltip formatter={v => rupee(v)}/>
                <Bar dataKey="revenue" fill="#55c6a5" radius={[0,6,6,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </section>

    {/* PRODUCTS */}
    <section className={`dashboard-section ${activePage === 'products' ? 'spotlight' : 'dimmed'}`} id="products">
      <h2 className="section-title">Products</h2>
      <div className="panel table-panel">
        <div className="panel-heading">
          <div><h2>Product performance</h2><p>Ranked by total revenue</p></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>PRODUCT</th><th>UNITS</th><th>REVENUE</th><th>PROFIT</th></tr></thead>
            <tbody>
              {products.map(p => (
                <tr key={p.product}>
                  <td><strong>{p.product}</strong></td>
                  <td>{p.units_sold}</td>
                  <td>{rupee(p.revenue)}</td>
                  <td className={p.profit >= 0 ? 'positive' : 'negative'}>{rupee(p.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    {/* AI ASSISTANT */}
    <section className={`dashboard-section ${activePage === 'assistant' ? 'spotlight' : 'dimmed'}`} id="assistant">
      <h2 className="section-title">AI Assistant</h2>
      <div className="panel assistant-panel">
        <div className="assistant-title">
          <div className="assistant-icon"><BrainCircuit size={20}/></div>
          <div><h2>Ask MarketPulse</h2><p>Your data, in plain English</p></div>
        </div>
        <form onSubmit={askQuestion}>
          <textarea value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask about your sales…" rows="3"/>
          <button className="ask-btn" disabled={busy}><Send size={16}/> Ask question</button>
        </form>
        {answer && (
          <div className="answer-box">
            <div className="answer-label"><Sparkles size={14}/> INSIGHT <span>{answer.mode}</span></div>
            <p>{answer.answer}</p>
            {Object.keys(answer.evidence || {}).length > 0 && <pre>{JSON.stringify(answer.evidence, null, 2)}</pre>}
          </div>
        )}
        <div className="suggestions">
          <span>Try asking</span>
          <button type="button" onClick={() => setQuestion('Which product generated the highest revenue?')}>Top product</button>
          <button type="button" onClick={() => setQuestion('What is my total profit?')}>Total profit</button>
          <button type="button" onClick={() => setQuestion('Which product is selling slowly?')}>Slow products</button>
        </div>
      </div>
    </section>
  </>
)}

      <footer>MarketPulse AI <span>•</span> Starter MVP · Sample data is included for demonstration</footer>
    </main>
  </div>;
}
function Metric({title,value,note,icon}) { return <div className="metric-card"><div className="metric-top"><span>{title}</span><div className="metric-icon">{icon}</div></div><strong>{value}</strong><small>{note}</small></div>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
