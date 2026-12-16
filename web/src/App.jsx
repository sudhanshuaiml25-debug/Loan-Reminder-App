import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Home, Landmark, LogOut, Plus, Receipt, Trash2, X } from "lucide-react";
import { api, daysLeft, dueLabel, inr, niceDate, today, tone, token } from "./api";

/* ---------- small helpers ---------- */
function useLoad(path) {
  const [s, set] = useState({ data: null, error: "", loading: true });
  const load = useCallback(() => {
    api(path)
      .then((data) => set({ data, error: "", loading: false }))
      .catch((e) => set((p) => ({ ...p, error: e.message, loading: false })));
  }, [path]);
  useEffect(() => { set((p) => ({ ...p, loading: true })); load(); }, [load]);
  return { ...s, reload: load };
}

const Field = ({ label, ...p }) => (
  <label className="field"><span>{label}</span><input {...p} /></label>
);
const Progress = ({ value, tone: t = "calm" }) => (
  <div className="bar" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
    <i className={t} style={{ width: `${Math.min(100, value)}%` }} />
  </div>
);
const Badge = ({ loan }) => <span className={`badge ${tone(loan)}`}>{dueLabel(loan)}</span>;
const State = ({ loading, error, retry, empty, children }) =>
  loading ? <div className="skeleton" aria-busy="true" />
  : error ? <div className="note bad">{error} <button className="link" onClick={retry}>Retry</button></div>
  : empty ? <div className="empty">{empty}</div> : children;

function Modal({ title, onClose, children }) {
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <header><h2>{title}</h2><button className="icon" onClick={onClose} aria-label="Close"><X size={20} /></button></header>
        {children}
      </div>
    </div>
  );
}

/* ---------- auth ---------- */
function Auth({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", shop_name: "", phone: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const body = mode === "login" ? { email: f.email, password: f.password } : f;
      const d = await api(`/auth/${mode}`, { method: "POST", body });
      localStorage.setItem("token", d.access_token); onAuth(d.user);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  return (
    <main className="auth">
      <section className="hero">
        <div className="brand"><Landmark size={22} /> Loan Reminder</div>
        <h1>Know what you owe.<br />Pay before it's due.</h1>
        <p>One honest page for every loan, every payment and every day's sales.</p>
        <div className="ledger" aria-hidden="true">
          <div><span>Ramesh Traders</span><b>₹8,200</b><em className="badge warn">3 days left</em></div>
          <div><span>Mahalakshmi Finance</span><b>₹14,500</b><em className="badge calm">21 days left</em></div>
        </div>
      </section>
      <form className="panel" onSubmit={submit}>
        <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
        <div className="tabs" role="tablist">
          {["login", "register"].map((m) => (
            <button type="button" key={m} role="tab" aria-selected={mode === m} className={mode === m ? "on" : ""} onClick={() => { setMode(m); setErr(""); }}>
              {m === "login" ? "Log in" : "Register"}
            </button>
          ))}
        </div>
        {mode === "register" && (<>
          <Field label="Your name" value={f.name} onChange={set("name")} required autoComplete="name" />
          <div className="two">
            <Field label="Shop name" value={f.shop_name} onChange={set("shop_name")} />
            <Field label="Phone" value={f.phone} onChange={set("phone")} inputMode="tel" />
          </div>
        </>)}
        <Field label="Email" type="email" value={f.email} onChange={set("email")} required autoComplete="email" />
        <Field label="Password" type="password" value={f.password} onChange={set("password")} required minLength={6} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        {err && <div className="note bad" role="alert">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
      </form>
    </main>
  );
}

/* ---------- dashboard ---------- */
function Dashboard({ user, open }) {
  const { data: d, loading, error, reload } = useLoad(`/dashboard?today=${today()}`);
  const hour = new Date().getHours();
  return (
    <>
      <header className="page-head">
        <div><p className="muted">{hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}</p><h1>{user.name.split(" ")[0]}{user.shop_name && <small> · {user.shop_name}</small>}</h1></div>
      </header>
      <State loading={loading} error={error} retry={reload}>
        {d && (<>
          <section className="owe">
            <p>You still owe</p>
            <strong>{inr(d.total_outstanding)}</strong>
            <Progress value={d.repayment_progress} tone="onDark" />
            <span>{Math.round(d.repayment_progress)}% of {inr(d.total_payable)} repaid · {d.active_loans} active loan{d.active_loans === 1 ? "" : "s"}</span>
          </section>
          {d.overdue_count > 0 && (
            <div className="note bad"><b>{d.overdue_count} overdue</b> · {inr(d.overdue_amount)} needs to be paid now.</div>
          )}
          <div className="grid">
            <section className="card">
              <h2>Coming up</h2>
              {d.reminders.length === 0 ? <p className="empty">Nothing due in the next 7 days. 🎉</p> : (
                <ul className="rows">
                  {d.reminders.map((l) => (
                    <li key={l.id}><button onClick={() => open("loan", l.id)}>
                      <span><b>{l.lender_name}</b><small>{inr(l.balance)} left · due {niceDate(l.due_date)}</small></span><Badge loan={l} />
                    </button></li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card">
              <h2>Sales</h2>
              <dl className="stats">
                <div><dt>Today</dt><dd>{inr(d.today_sales)}</dd></div>
                <div><dt>Last 7 days</dt><dd>{inr(d.week_sales)}</dd></div>
                <div><dt>This month</dt><dd>{inr(d.month_sales)}</dd></div>
              </dl>
              <button className="btn ghost" onClick={() => open("sales")}>Add today's sale</button>
            </section>
          </div>
        </>)}
      </State>
    </>
  );
}

/* ---------- loans ---------- */
function Loans({ open }) {
  const [filter, setFilter] = useState("all");
  const [adding, setAdding] = useState(false);
  const { data, loading, error, reload } = useLoad(`/loans${filter === "all" ? "" : `?status=${filter}`}`);
  return (
    <>
      <header className="page-head"><h1>Loans</h1><button className="btn sm" onClick={() => setAdding(true)}><Plus size={18} /> New loan</button></header>
      <div className="chips">{["all", "active", "paid"].map((c) => <button key={c} className={filter === c ? "on" : ""} onClick={() => setFilter(c)}>{c[0].toUpperCase() + c.slice(1)}</button>)}</div>
      <State loading={loading} error={error} retry={reload} empty={data && data.length === 0 && "No loans here yet. Add one to start tracking."}>
        <ul className="cards">
          {data?.map((l) => (
            <li key={l.id}><button className="card loan" onClick={() => open("loan", l.id)}>
              <div className="top"><b>{l.lender_name}</b><Badge loan={l} /></div>
              <div className="amt">{inr(l.balance)} <small>of {inr(l.total_payable)}</small></div>
              <Progress value={(l.amount_paid / l.total_payable) * 100} tone={tone(l)} />
              <small className="muted">Due {niceDate(l.due_date)}{l.interest_rate ? ` · ${l.interest_rate}% interest` : ""}</small>
            </button></li>
          ))}
        </ul>
      </State>
      {adding && <NewLoan onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
    </>
  );
}

function NewLoan({ onClose, onSaved }) {
  const [f, setF] = useState({ lender_name: "", principal: "", interest_rate: "", start_date: today(), due_date: "", notes: "" });
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const interest = (+f.principal || 0) * (+f.interest_rate || 0) / 100;
  async function save(e) {
    e.preventDefault(); setErr("");
    try { await api("/loans", { method: "POST", body: { ...f, principal: +f.principal, interest_rate: +f.interest_rate || 0 } }); onSaved(); }
    catch (x) { setErr(x.message); }
  }
  return (
    <Modal title="New loan" onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Lender name" value={f.lender_name} onChange={set("lender_name")} required autoFocus />
        <div className="two">
          <Field label="Amount (₹)" type="number" min="1" step="any" inputMode="decimal" value={f.principal} onChange={set("principal")} required />
          <Field label="Interest (%)" type="number" min="0" max="100" step="any" value={f.interest_rate} onChange={set("interest_rate")} />
        </div>
        <div className="two">
          <Field label="Start date" type="date" value={f.start_date} onChange={set("start_date")} required />
          <Field label="Due date" type="date" min={f.start_date} value={f.due_date} onChange={set("due_date")} required />
        </div>
        <Field label="Notes (optional)" value={f.notes} onChange={set("notes")} maxLength={500} />
        {+f.principal > 0 && <p className="hint">You will repay <b>{inr(+f.principal + interest)}</b> in total.</p>}
        {err && <div className="note bad" role="alert">{err}</div>}
        <button className="btn">Save loan</button>
      </form>
    </Modal>
  );
}

/* ---------- loan details ---------- */
function LoanDetail({ id, back }) {
  const { data, loading, error, reload } = useLoad(`/loans/${id}`);
  const [f, setF] = useState({ amount: "", date: today(), note: "" });
  const [err, setErr] = useState("");
  const [view, setView] = useState(null);
  const d = view || data;

  async function pay(e) {
    e.preventDefault(); setErr("");
    try { setView(await api(`/loans/${id}/repayments`, { method: "POST", body: { ...f, amount: +f.amount } })); setF({ ...f, amount: "", note: "" }); }
    catch (x) { setErr(x.message); }
  }
  async function undo(rid) { setView(await api(`/repayments/${rid}`, { method: "DELETE" })); }
  async function remove() {
    if (!confirm("Delete this loan and all its repayments?")) return;
    await api(`/loans/${id}`, { method: "DELETE" }); back();
  }
  const l = d?.loan;
  return (
    <>
      <button className="link back" onClick={back}><ArrowLeft size={18} /> Loans</button>
      <State loading={loading && !view} error={error} retry={reload}>
        {l && (<>
          <header className="page-head"><div><h1>{l.lender_name}</h1><Badge loan={l} /></div><button className="icon danger" onClick={remove} aria-label="Delete loan"><Trash2 size={20} /></button></header>
          <section className="owe small">
            <p>{l.status === "paid" ? "Fully repaid 🎉" : "Balance to pay"}</p>
            <strong>{inr(l.balance)}</strong>
            <Progress value={(l.amount_paid / l.total_payable) * 100} tone="onDark" />
            <span>{inr(l.amount_paid)} paid of {inr(l.total_payable)}</span>
          </section>
          <dl className="stats facts">
            <div><dt>Amount borrowed</dt><dd>{inr(l.principal)}</dd></div>
            <div><dt>Interest ({l.interest_rate}%)</dt><dd>{inr(l.interest_amount)}</dd></div>
            <div><dt>Started</dt><dd>{niceDate(l.start_date)}</dd></div>
            <div><dt>Due</dt><dd>{niceDate(l.due_date)}</dd></div>
          </dl>
          {l.notes && <p className="note">{l.notes}</p>}
          <div className="grid">
            {l.status === "active" && (
              <form className="card" onSubmit={pay}>
                <h2>Record a payment</h2>
                <Field label="Amount (₹)" type="number" min="1" max={l.balance} step="any" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required />
                <Field label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required />
                <Field label="Note (optional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={200} />
                {err && <div className="note bad" role="alert">{err}</div>}
                <button className="btn">Add payment</button>
              </form>
            )}
            <section className="card">
              <h2>Payment history</h2>
              {d.repayments.length === 0 ? <p className="empty">No payments yet.</p> : (
                <ul className="rows">
                  {d.repayments.map((r) => (
                    <li key={r.id}><div><span><b>{inr(r.amount)}</b><small>{niceDate(r.date)}{r.note && ` · ${r.note}`}</small></span>
                      <button className="icon" onClick={() => undo(r.id)} aria-label="Remove payment"><Trash2 size={18} /></button></div></li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>)}
      </State>
    </>
  );
}

/* ---------- sales ---------- */
function Sales() {
  const sales = useLoad("/sales?limit=100");
  const dash = useLoad(`/dashboard?today=${today()}`);
  const [f, setF] = useState({ amount: "", date: today(), note: "" });
  const [err, setErr] = useState("");
  async function add(e) {
    e.preventDefault(); setErr("");
    try { await api("/sales", { method: "POST", body: { ...f, amount: +f.amount } }); setF({ ...f, amount: "", note: "" }); sales.reload(); dash.reload(); }
    catch (x) { setErr(x.message); }
  }
  async function del(id) { await api(`/sales/${id}`, { method: "DELETE" }); sales.reload(); dash.reload(); }
  const d = dash.data;
  return (
    <>
      <header className="page-head"><h1>Daily sales</h1></header>
      {d && <dl className="stats band"><div><dt>Today</dt><dd>{inr(d.today_sales)}</dd></div><div><dt>Last 7 days</dt><dd>{inr(d.week_sales)}</dd></div><div><dt>This month</dt><dd>{inr(d.month_sales)}</dd></div></dl>}
      <div className="grid">
        <form className="card" onSubmit={add}>
          <h2>Add a sale</h2>
          <Field label="Amount (₹)" type="number" min="1" step="any" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required />
          <Field label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required />
          <Field label="Note (optional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={200} />
          {err && <div className="note bad" role="alert">{err}</div>}
          <button className="btn">Save sale</button>
        </form>
        <section className="card">
          <h2>Recent sales</h2>
          <State loading={sales.loading} error={sales.error} retry={sales.reload} empty={sales.data?.length === 0 && "No sales logged yet."}>
            <ul className="rows">
              {sales.data?.map((s) => (
                <li key={s.id}><div><span><b>{inr(s.amount)}</b><small>{niceDate(s.date)}{s.note && ` · ${s.note}`}</small></span>
                  <button className="icon" onClick={() => del(s.id)} aria-label="Delete sale"><Trash2 size={18} /></button></div></li>
              ))}
            </ul>
          </State>
        </section>
      </div>
    </>
  );
}

/* ---------- app shell ---------- */
const NAV = [["home", "Home", Home], ["loans", "Loans", Landmark], ["sales", "Sales", Receipt]];

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!token());
  const [route, setRoute] = useState({ page: "home", id: null });
  useEffect(() => { if (token()) api("/auth/me").then(setUser).catch(() => localStorage.removeItem("token")).finally(() => setReady(true)); }, []);
  const go = (page, id = null) => { setRoute({ page, id }); scrollTo(0, 0); };
  const logout = () => { localStorage.removeItem("token"); setUser(null); };

  if (!ready) return <div className="splash" />;
  if (!user) return <Auth onAuth={setUser} />;
  const active = route.page === "loan" ? "loans" : route.page;
  return (
    <div className="shell">
      <nav aria-label="Main">
        <div className="brand"><Landmark size={22} /><span>Loan Reminder</span></div>
        {NAV.map(([k, label, Icon]) => (
          <button key={k} className={active === k ? "on" : ""} onClick={() => go(k)} aria-current={active === k ? "page" : undefined}><Icon size={22} /><span>{label}</span></button>
        ))}
        <button className="out" onClick={logout}><LogOut size={22} /><span>Log out</span></button>
      </nav>
      <main className="content">
        {route.page === "home" && <Dashboard user={user} open={go} />}
        {route.page === "loans" && <Loans open={go} />}
        {route.page === "loan" && <LoanDetail id={route.id} back={() => go("loans")} />}
        {route.page === "sales" && <Sales />}
      </main>
    </div>
  );
}
