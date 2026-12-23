import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { readGuestResults } from "../services/guestResults";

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
  return <Layout role="student"><div className="page-heading"><div><span className="eyebrow">YOUR DASHBOARD</span><h1>Welcome{user?.name ? `, ${user.name}` : ""}!</h1><p>See your completed quizzes and join a new game.</p></div><Link className="button button-primary" to="/join">Join quiz</Link></div>
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="stats-grid"><div className="stat-card"><span>Completed tests</span><b>{data?.total ?? "—"}</b></div></div>
    <div className="panel"><div className="section-heading"><h2>Recent results</h2></div><p className="muted">{user?.role === "student" ? "Results are linked to your account when you join while signed in. Earlier unlinked games cannot be recovered here." : "Guest results are saved only in this browser on this device (up to 50). Clearing browser data removes them."}</p>
      {data && !data.results.length ? <p className="muted">No completed tests yet.</p> : <div className="table-wrap"><table><thead><tr><th>Quiz</th><th>Completed</th><th>Score</th><th>Rank</th></tr></thead><tbody>{data?.results.map(result => <tr key={`${result.sessionId}-${result.participantId || ""}`}><td>{result.title}</td><td>{result.completedAt ? new Date(result.completedAt).toLocaleString() : "—"}</td><td>{result.score} pts</td><td>{result.rank ? `#${result.rank}` : "—"}</td></tr>)}</tbody></table></div>}
    </div>
  </Layout>;
}
