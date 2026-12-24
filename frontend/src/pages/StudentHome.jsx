import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { readGuestResults } from "../services/guestResults";
import { Trophy, KeyRound } from "lucide-react";

export default function StudentHome() {
  const { user, loading } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (loading) return;
    setData(null); setError("");
    if (user?.role === "student") {
      api.get("/sessions/my/results").then(response => setData(response.data)).catch(e => setError(e.response?.data?.message || "Could not load your results"));
    } else {
      try { const results = readGuestResults(); setData({ total: results.length, results }); }
      catch { setError("Could not read guest results from this browser."); }
    }
  }, [user, loading]);
  return <Layout role="student"><div className="page-heading"><div><span className="eyebrow"><i className="pulse-dot"/>YOUR DASHBOARD</span><h1>Welcome{user?.name ? `, ${user.name}` : ""}!</h1><p>See your completed quizzes and join a new game.</p></div><Link className="button button-primary" to="/join"><KeyRound size={16}/> Join quiz</Link></div>
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="stats-grid"><div className="stat-card stat-gold"><span className="stat-tile"><Trophy size={20}/></span><div className="stat-body"><span>Completed tests</span><b>{data?.total ?? "—"}</b></div></div></div>
    <div className="panel table-panel"><div className="section-heading"><h2>Recent results</h2></div><p className="muted">{user?.role === "student" ? "Results are linked to your account when you join while signed in. Earlier unlinked games cannot be recovered here." : "Guest results are saved only in this browser on this device (up to 50). Clearing browser data removes them."}</p>
      {data && !data.results.length ? <div className="empty-state"><svg className="empty-art" viewBox="0 0 96 96" aria-hidden="true"><path d="M30 22h36v8c0 11-8 20-18 20s-18-9-18-20z" fill="#fbbf24"/><path d="M30 26h-8a10 10 0 0 0 8 12zM66 26h8a10 10 0 0 1-8 12z" fill="#d89e00"/><rect x="42" y="50" width="12" height="16" rx="4" fill="#8b5cf6"/><rect x="32" y="66" width="32" height="8" rx="4" fill="#6d28d9"/></svg><h3>No completed tests yet</h3><p>Join a game with the PIN from your teacher and your podium shows up here.</p></div>
        : <div className="table-wrap"><table><thead><tr><th>Quiz</th><th>Completed</th><th>Score</th><th>Rank</th></tr></thead><tbody>{data?.results.map(result => <tr key={`${result.sessionId}-${result.participantId || ""}`}><td><strong>{result.title}</strong></td><td>{result.completedAt ? new Date(result.completedAt).toLocaleString() : "—"}</td><td><span className="score-cell">{result.score} pts</span></td><td>{result.rank ? <span className="rank-chip">#{result.rank}</span> : "—"}</td></tr>)}</tbody></table></div>}
    </div>
  </Layout>;
}
