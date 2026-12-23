import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GraduationCap, ClipboardList, Radio, CircleCheck } from "lucide-react";
import Layout from "../components/Layout";
import api from "../services/api";

export default function Admin() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api.get("/admin/overview").then(response => setData(response.data)).catch(e => setError(e.response?.data?.message || "Could not load overview")); }, []);
  const stats = data?.stats;
  return <Layout role="admin">
    <div className="page-heading"><div><span className="eyebrow">ADMIN CONTROL CENTER</span><h1>Platform overview</h1><p>Monitor QuizCraft users, quizzes and live activity.</p></div></div>
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="stats-grid">{[[GraduationCap, "Students", stats?.students], [ClipboardList, "Quizzes", stats?.quizzes], [Radio, "Active sessions", stats?.activeSessions], [CircleCheck, "Completed tests", stats?.completedSessions]].map(([Icon, label, value]) => <div className="stat-card" key={label}><Icon/><span>{label}</span><b>{value ?? "—"}</b></div>)}</div>
    <div className="panel"><div className="section-heading"><h2>Recent completed tests</h2><span className="muted">Last 20</span></div>
      {data && !data.recentResults.length ? <p className="muted">No completed test results yet.</p> : <div className="table-wrap"><table><thead><tr><th>Quiz</th><th>Completed</th><th>Players</th><th>Winner</th><th>Results</th></tr></thead><tbody>{data?.recentResults.map(result => <tr key={result.sessionId}><td>{result.title}</td><td>{new Date(result.completedAt).toLocaleString()}</td><td>{result.players}</td><td>{result.winner || "—"}</td><td><Link to={`/admin/results/${result.sessionId}`}>View results</Link></td></tr>)}</tbody></table></div>}
    </div>
  </Layout>;
}
