import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { createSocket } from "../socket/socket";
import { Trophy, KeyRound, Bell } from "lucide-react";

export default function StudentHome() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [invitations, setInvitations] = useState([]);
  const [inviteError, setInviteError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) { navigate("/join", { replace: true }); return; }
    setData(null); setError("");
    if (user?.role === "student") {
      api.get("/sessions/my/results")
        .then(response => setData(response.data))
        .catch(e => setError(e.response?.data?.message || "Could not load your results"));
      loadInvitations();
    }
  }, [user, loading, navigate]);

  // Real-time invitation socket listener
  useEffect(() => {
    if (!user || user.role !== "student") return;
    const token = localStorage.getItem("quizcraft_token");
    if (!token) return;
    const socket = createSocket();
    socket.on("connect", () => {
      socket.emit("register-socket", { userId: user._id || user.id });
    });
    socket.on("quiz-invitation", (invitation) => {
      setInvitations(prev => {
        // avoid duplicates
        if (prev.find(i => String(i.sessionId) === String(invitation.sessionId))) return prev;
        return [invitation, ...prev];
      });
    });
    return () => socket.disconnect();
  }, [user]);

  async function loadInvitations() {
    try {
      const { data } = await api.get("/sessions/my/invitations");
      setInvitations(data.invitations || []);
    } catch (e) {
      setInviteError(e.response?.data?.message || "Could not load invitations");
    }
  }

  function acceptInvitation(invitation) {
    // Navigate to join page pre-filled with the PIN
    navigate(`/join?pin=${invitation.gamePin}`);
  }

  function dismissInvitation(sessionId) {
    setInvitations(prev => prev.filter(i => String(i.sessionId) !== String(sessionId)));
  }

  return (
    <Layout role="student">
      <div className="page-heading">
        <div>
          <span className="eyebrow"><i className="pulse-dot"/>YOUR DASHBOARD</span>
          <h1>Welcome{user?.name ? `, ${user.name}` : ""}!</h1>
          <p>See your completed quizzes and join a new game.</p>
        </div>
        <Link className="button button-primary" to="/join"><KeyRound size={16}/> Join quiz</Link>
      </div>

      {/* Quiz Invitations Section */}
      {invitations.length > 0 && (
        <div className="panel invitation-panel">
          <div className="section-heading">
            <h2><Bell size={18}/> Quiz Invitations</h2>
            <span className="count-badge">{invitations.length} pending</span>
          </div>
          <p className="muted">Your teacher has invited you to a quiz. Accept to join the room.</p>
          <div className="invitation-list">
            {invitations.map(inv => (
              <div className="invitation-row" key={String(inv.sessionId)}>
                <div className="invitation-info">
                  <strong className="invitation-title">{inv.quizTitle}</strong>
                  <span className="invitation-pin">PIN: <b>{inv.gamePin}</b></span>
                  {inv.joinLimit && <span className="muted">Limit: {inv.joinLimit} students</span>}
                </div>
                <div className="invitation-actions">
                  <button
                    className="button button-primary button-small"
                    onClick={() => acceptInvitation(inv)}
                  >
                    Accept &amp; Join
                  </button>
                  <button
                    className="button button-outline button-small"
                    onClick={() => dismissInvitation(inv.sessionId)}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {inviteError && <div className="alert" role="alert">{inviteError}</div>}
      {error && <div className="alert" role="alert">{error}</div>}

      <div className="stats-grid">
        <div className="stat-card stat-gold">
          <span className="stat-tile"><Trophy size={20}/></span>
          <div className="stat-body"><span>Completed tests</span><b>{data?.total ?? "—"}</b></div>
        </div>
      </div>

      <div className="panel table-panel">
        <div className="section-heading"><h2>Recent results</h2></div>
        <p className="muted">Results are linked to your account when you join while signed in. Earlier unlinked games cannot be recovered here.</p>
        {data && !data.results.length
          ? <div className="empty-state">
              <svg className="empty-art" viewBox="0 0 96 96" aria-hidden="true">
                <path d="M30 22h36v8c0 11-8 20-18 20s-18-9-18-20z" fill="#fbbf24"/>
                <path d="M30 26h-8a10 10 0 0 0 8 12zM66 26h8a10 10 0 0 1-8 12z" fill="#d89e00"/>
                <rect x="42" y="50" width="12" height="16" rx="4" fill="#8b5cf6"/>
                <rect x="32" y="66" width="32" height="8" rx="4" fill="#6d28d9"/>
              </svg>
              <h3>No completed tests yet</h3>
              <p>Join a game with the PIN from your teacher and your podium shows up here.</p>
            </div>
          : <div className="table-wrap">
              <table>
                <thead><tr><th>Quiz</th><th>Completed</th><th>Score</th><th>Rank</th></tr></thead>
                <tbody>
                  {data?.results.map(result => (
                    <tr key={`${result.sessionId}-${result.participantId || ""}`}>
                      <td><strong>{result.title}</strong></td>
                      <td>{result.completedAt ? new Date(result.completedAt).toLocaleString() : "—"}</td>
                      <td><span className="score-cell">{result.score} pts</span></td>
                      <td>{result.rank ? <span className="rank-chip">#{result.rank}</span> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
        }
      </div>
    </Layout>
  );
}
