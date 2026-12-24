import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GraduationCap, ClipboardList, Radio, CircleCheck, ArrowRight, Sparkles, UsersRound } from "lucide-react";
import Layout from "../components/Layout";
import api from "../services/api";

export default function Admin() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api.get("/admin/overview").then(response => setData(response.data)).catch(e => setError(e.response?.data?.message || "Could not load overview")); }, []);
  const stats = data?.stats;
  const cards = [
    [GraduationCap, "Students", stats?.students, "stat-violet"],
    [ClipboardList, "Quizzes", stats?.quizzes, "stat-blue"],
    [Radio, "Active sessions", stats?.activeSessions, "stat-gold"],
    [CircleCheck, "Completed tests", stats?.completedSessions, "stat-green"]
  ];
  return <Layout role="admin">
    <div className="page-heading"><div><span className="eyebrow"><i className="pulse-dot"/>ADMIN CONTROL CENTER</span><h1>Platform overview</h1><p>Monitor QuizCraft users, quizzes and live activity.</p></div><span className="heading-accent" aria-hidden="true"><Sparkles size={26}/></span></div>
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="stats-grid">{cards.map(([Icon, label, value, tone]) => <div className={`stat-card ${tone}`} key={label}><span className="stat-tile"><Icon size={20}/></span><div className="stat-body"><span>{label}</span><b>{value ?? "—"}</b></div></div>)}</div>
    <div className="panel action-panel"><div className="section-heading"><h2>Quick actions</h2><span className="muted">Run a live game</span></div>
      <div className="admin-actions"><Link className="pill-link" to="/admin/host-quiz"><Radio size={13}/> Host a quiz</Link><Link className="pill-link" to="/admin/groups"><UsersRound size={13}/> Student groups</Link></div>
    </div>
    <div className="panel table-panel"><div className="section-heading"><h2>Recent completed tests</h2><span className="muted">Last 20</span></div>
      {data && !data.recentResults.length ? <div className="empty-state"><svg className="empty-art" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="52" r="34" fill="rgba(255,255,255,.08)"/><path d="M48 12l6 13 14 2-10 10 3 14-13-7-13 7 3-14-10-10 14-2z" fill="#fbbf24"/><rect x="42" y="62" width="12" height="18" rx="4" fill="#8b5cf6"/><rect x="32" y="76" width="32" height="8" rx="4" fill="#6d28d9"/></svg><h3>No completed tests yet</h3><p>Host a live session and let it finish to see podiums show up here.</p></div>
        : <div className="table-wrap"><table><thead><tr><th>Quiz</th><th>Completed</th><th>Players</th><th>Winner</th><th>Results</th></tr></thead><tbody>{data?.recentResults.map(result => <tr key={result.sessionId}><td><strong>{result.title}</strong></td><td>{new Date(result.completedAt).toLocaleString()}</td><td>{result.players}</td><td>{result.winner || "—"}</td><td><Link className="pill-link" to={`/admin/results/${result.sessionId}`}>View results <ArrowRight size={13}/></Link></td></tr>)}</tbody></table></div>}
    </div>
  </Layout>;
}
