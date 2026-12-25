import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import Leaderboard from "../components/Leaderboard";
import QuestionResults from "../components/QuestionResults";
import QuestionOptions from "../components/QuestionOptions";
import Avatar from "../components/Avatar";
import { createSocket } from "../socket/socket";

export function HostQuestion({ question }) {
  return <div className="question-banner"><span className="eyebrow">ON SCREEN NOW</span><h2>{question.text}</h2>{question.imageUrl && <img className="question-preview" src={question.imageUrl} alt="Quiz question"/>}<p className="muted">Question {question.index + 1} of {question.total} · {question.timeLimit} seconds</p><QuestionOptions options={question.options} readOnly/></div>;
}

export default function Host() {
  const { sessionId } = useParams(); const [params] = useSearchParams(); const pin = params.get("pin");
  const [socket, setSocket] = useState(null); const [connected, setConnected] = useState(false); const [players, setPlayers] = useState([]); const [requests, setRequests] = useState([]); const [deciding, setDeciding] = useState(""); const [question, setQuestion] = useState(null); const [results, setResults] = useState(null); const [leaderboard, setLeaderboard] = useState([]); const [status, setStatus] = useState("WAITING"); const [advanceMode, setAdvanceMode] = useState("automatic"); const [advancing, setAdvancing] = useState(false); const [error, setError] = useState("");
  useEffect(() => {
    const s = createSocket(); setSocket(s);
    let version = 0;
    function syncRoom() {
      const currentVersion = version;
      s.timeout(10000).emit("teacher:host", { sessionId }, (err, r) => {
        if (err || !r?.ok) { setConnected(false); setError(err ? "Could not connect to the room. Please retry." : r.message); return; }
        if (currentVersion !== version) { syncRoom(); return; }
        setPlayers(r.players); setRequests(r.requests); setStatus(r.status); setAdvanceMode(r.questionAdvanceMode); setQuestion(r.question); setResults(r.results); if (r.leaderboard) setLeaderboard(r.leaderboard); setConnected(true); setError("");
      });
    }
    s.on("connect", syncRoom);
    s.on("disconnect", () => { setConnected(false); setError("Connection lost. Reconnecting..."); });
    s.on("connect_error", () => { setConnected(false); setError("Could not connect to the room."); });
    s.on("join-request", p => {
      if (p.approvalStatus === "APPROVED") { version++; setPlayers(old => old.some(item => item._id === p._id) ? old : [...old, { _id: p._id, displayName: p.displayName, avatarId: p.avatarId, approvalStatus: "APPROVED" }]); return; }
      version++; setRequests(old => old.some(item => item._id === p._id) ? old : [...old, p]);
    });
    s.on("request-decided", ({ participant, approvalStatus }) => {
      version++;
      setRequests(old => old.filter(p => p._id !== participant._id));
      if (approvalStatus === "APPROVED") setPlayers(old => old.some(p => p._id === participant._id) ? old : [...old, participant]);
    });
    s.on("new-question", q => { version++; setQuestion(q); setResults(null); setLeaderboard(rows => rows.map(({ pointsEarned, ...row }) => row)); setStatus("ACTIVE"); });
    s.on("question-ended", data => { version++; setResults(data); setLeaderboard([]); });
    s.on("leaderboard-update", rows => { version++; setLeaderboard(rows); });
    s.on("quiz-completed", rows => { version++; setResults(null); setLeaderboard(rows); setStatus("COMPLETED"); });
    s.on("player-removed", ({ participantId }) => { version++; setPlayers(old => old.filter(p => String(p._id) !== String(participantId))); });
    s.on("session-error", ({ message }) => setError(message));
    return () => s.disconnect();
  }, [sessionId]);
  function decide(participantId, approve) {
    setDeciding(participantId); setError("");
    socket.timeout(10000).emit("teacher:decide", { sessionId, participantId, approve }, (err, r) => {
      setDeciding("");
      if (err || !r?.ok) setError(err ? "Could not send decision. Please retry." : r.message);
    });
  }
  function start() { socket?.timeout(10000).emit("teacher:start", { sessionId }, (err, r) => { if (err || !r?.ok) setError(err ? "Could not start quiz. Please retry." : r.message); }); }
  function nextQuestion() {
    setAdvancing(true); setError("");
    socket.timeout(10000).emit("teacher:next", { sessionId, questionIndex: results.index }, (err, r) => {
      setAdvancing(false);
      if (err || !r?.ok) setError(err ? "Could not advance quiz. Please retry." : r.message);
    });
  }
  return <Layout role="admin"><div className="page-heading"><div><span className="eyebrow">LIVE HOST CONTROL</span><h1>Quiz room</h1><p>Share this PIN with your students.</p></div><div className="pin-display"><span>GAME PIN</span><b>{pin}</b></div></div>{error && <div className="alert">{error}</div>}
    <div className="panel host-panel"><div className="section-heading"><h2>{status === "WAITING" ? "Waiting room" : status === "ACTIVE" ? "Quiz in progress" : "Quiz completed"}</h2><span className="status-pill">{status}</span></div>
      {status === "WAITING" && <><p className="muted">Accept students before starting the quiz.</p>
        {requests.length > 0 && <div className="join-requests"><h3>Join requests ({requests.length})</h3>{requests.map(p => <div className="join-request" key={p._id}><div className="player-name"><Avatar id={p.avatarId}/><b>{p.displayName}</b></div><div><button className="button button-small button-outline" disabled={!connected || !!deciding} onClick={() => decide(p._id, false)}>Decline</button> <button className="button button-small button-primary" disabled={!connected || !!deciding} onClick={() => decide(p._id, true)}>Accept</button></div></div>)}</div>}
        <h3>Joined players ({players.length})</h3><div className="player-chips">{players.map(p => <span key={p._id}><Avatar id={p.avatarId}/>{p.displayName}</span>)}</div><div className="host-actions"><button className="button button-primary" disabled={!connected || requests.length > 0 || !!deciding} onClick={start}>Start quiz</button></div></>}
      {question && status === "ACTIVE" && !results && <HostQuestion question={question}/>}
      {status === "ACTIVE" && results && advanceMode === "manual" && <div className="host-actions"><button className="button button-primary" disabled={!connected || advancing} onClick={nextQuestion}>{advancing ? "Please wait..." : results.index + 1 === results.total ? "Finish quiz" : "Next question"}</button></div>}
      {status === "COMPLETED" && <h2>Great work! The quiz has finished.</h2>}
    </div>
    {status === "ACTIVE" && results ? <div className="reveal-grid"><QuestionResults results={results}/><div className="panel scoreboard-panel"><h2>Scoreboard</h2>{leaderboard.length ? <Leaderboard rows={leaderboard}/> : <p className="muted">Loading scores...</p>}</div></div> :
      <div className="panel scoreboard-panel"><h2>{status === "COMPLETED" ? "Final leaderboard" : "Live leaderboard"}</h2>{leaderboard.length ? <Leaderboard rows={leaderboard} final={status === "COMPLETED"}/> : <p className="muted">Leaderboard will appear after the first question.</p>}</div>}
  </Layout>;
}
