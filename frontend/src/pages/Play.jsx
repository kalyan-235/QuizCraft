import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import { createSocket } from "../socket/socket";
import QuestionOptions from "../components/QuestionOptions";
import QuestionResults from "../components/QuestionResults";
import Leaderboard from "../components/Leaderboard";
import Avatar from "../components/Avatar";
import AnswerResult from "../components/AnswerResult";
import { useAuth } from "../context/AuthContext";
import { saveGuestResult } from "../services/guestResults";

export function ActiveQuestion({ question, selected, seconds, answer, feedback, results, revealedSelection, leaderboard, participantId, displayName, avatarId }) {
  if (results) {
    const myScore = leaderboard.find(row => row.participantId === participantId);
    return <>
      <AnswerResult selectedIndex={revealedSelection} correctIndex={results.correctIndex} pointsEarned={myScore?.pointsEarned}/>
      <div className="reveal-grid"><QuestionResults results={results}/><div className="panel scoreboard-panel"><h2>Scoreboard</h2>{leaderboard.length ? <Leaderboard rows={leaderboard} participantId={participantId}/> : <p className="muted">Loading scores...</p>}</div></div>
    </>;
  }
  if (!question) return null;
  const myIndex = leaderboard.findIndex(row => row.participantId === participantId);
  const me = leaderboard[myIndex];
  const ahead = me && leaderboard.slice(0, myIndex).reverse().find(row => row.totalScore > me.totalScore);
  const score = me?.totalScore ?? (question.index === 0 ? 0 : null);
  const timeLimit = question.timeLimit || 20;
  const timerPct = Math.max(0, Math.min(100, Math.round(seconds / timeLimit * 100)));
  return <>
    <div className="player-score panel" aria-label="Your profile and score"><span className="player-score-avatar"><Avatar id={me?.avatarId ?? avatarId}/></span><div className="player-score-name"><span className="muted">YOUR PROFILE</span><strong>{me?.displayName || displayName}</strong></div><div className="player-score-points"><span className="muted">YOUR SCORE</span><strong>{score === null ? "Unavailable" : `${score} pts`}</strong></div></div>
    <div className="panel game-panel"><div className="game-top"><span>QUESTION {question.index + 1} / {question.total}</span><span className={`timer ${seconds <= 5 ? "timer-warning" : ""}`}>{seconds}s</span></div><div className={`timer-bar ${seconds <= 5 ? "low" : ""}`} aria-hidden="true"><span style={{ width: `${timerPct}%` }}/></div><h1>{question.text}</h1>{question.imageUrl && <img className="game-image" src={question.imageUrl} alt="Question"/>}<QuestionOptions options={question.options} selected={selected} onSelect={answer} disabled={selected !== null || seconds <= 0}/>{feedback && <div className="feedback">{feedback}</div>}</div>
    <div className="player-ahead">{ahead ? <>Just ahead: <strong>{ahead.displayName}</strong> · {ahead.totalScore} pts</> : me ? "No player has a higher score." : question.index === 0 ? "Everyone starts with 0 points." : "Previous scores are unavailable."}</div>
  </>;
}

export default function Play() {
  const { sessionId } = useParams(); const { user } = useAuth(); const [question, setQuestion] = useState(null); const [socket, setSocket] = useState(null);
  const [selected, setSelected] = useState(null); const [revealedSelection, setRevealedSelection] = useState(undefined); const [avatarId, setAvatarId] = useState(0); const [displayName, setDisplayName] = useState(""); const [feedback, setFeedback] = useState(""); const [connectionError, setConnectionError] = useState(""); const [approval, setApproval] = useState("CONNECTING"); const [players, setPlayers] = useState([]); const [participantId, setParticipantId] = useState(""); const [results, setResults] = useState(null); const [leaderboard, setLeaderboard] = useState([]); const [status, setStatus] = useState("WAITING"); const [seconds, setSeconds] = useState(0);
  const questionIndex = useRef(null);
  useEffect(() => {
    const player = JSON.parse(sessionStorage.getItem("quizcraft_player") || "null");
    if (!player || player.sessionId !== sessionId) { setConnectionError("Player session missing. Return to Join Quiz."); return; }
    setParticipantId(player.participantId); setAvatarId(player.avatarId ?? 0); setDisplayName(player.displayName);
    const s = createSocket(); setSocket(s);
    function saveResult(rows, completedAt) {
      try { saveGuestResult(player, rows, completedAt); }
      catch (error) { setFeedback(`Could not save your guest result: ${error.message}`); }
    }
    let joinVersion = 0;
    let stateVersion = 0;
    function joinRoom() {
      const currentVersion = ++joinVersion;
      const currentStateVersion = stateVersion;
      s.timeout(10000).emit("player:join", { sessionId, participantId: player.participantId }, (err, r) => {
        if (currentVersion !== joinVersion) return;
        if (err || !r?.ok) { setConnectionError(err ? "Could not join the room. Please try again." : r.message); return; }
        if (currentStateVersion !== stateVersion) { joinRoom(); return; }
        setConnectionError(""); setApproval(r.approvalStatus);
        if (r.approvalStatus === "APPROVED") {
          setStatus(r.status); setPlayers(r.players); setResults(r.results);
          setRevealedSelection(r.results ? (r.selectedIndex ?? null) : undefined);
          if (r.leaderboard) setLeaderboard(r.leaderboard);
          if (r.status === "COMPLETED" && r.leaderboard) { setFeedback(""); saveResult(r.leaderboard, r.completedAt); }
          if (r.question) {
            questionIndex.current = r.question.index; setQuestion(r.question); setSelected(r.selectedIndex);
            setSeconds(Math.max(0, Math.ceil((r.question.endsAt - Date.now()) / 1000)));
          }
        }
      });
    }
    s.on("connect", joinRoom);
    s.on("disconnect", () => setConnectionError("Connection lost. Reconnecting..."));
    s.on("connect_error", () => setConnectionError("Could not connect to the room."));
    s.on("join-decision", ({ approvalStatus }) => {
      joinVersion++;
      setApproval(approvalStatus);
      if (approvalStatus === "APPROVED") joinRoom();
    });
    s.on("join-approved", () => { joinVersion++; joinRoom(); });
    s.on("join-rejected", ({ reason }) => { joinVersion++; setApproval("REJECTED"); setConnectionError(reason || "The admin declined your request to join."); });
    s.on("kicked", ({ reason }) => { joinVersion++; setApproval("REJECTED"); setConnectionError(reason || "The admin removed you from this room."); });
    s.on("player-approved", p => { stateVersion++; setPlayers(old => old.some(item => item._id === p._id) ? old : [...old, p]); });
    s.on("quiz-started", () => { stateVersion++; setStatus("ACTIVE"); });
    s.on("new-question", q => { stateVersion++; questionIndex.current = q.index; setQuestion(q); setResults(null); setRevealedSelection(undefined); setLeaderboard(rows => rows.map(({ pointsEarned, ...row }) => row)); setSelected(null); setFeedback(""); setSeconds(Math.max(0, Math.ceil((q.endsAt - Date.now()) / 1000))); setStatus("ACTIVE"); });
    s.on("question-ended", data => { stateVersion++; setResults(data); setRevealedSelection(undefined); setLeaderboard([]); setFeedback(""); joinRoom(); });
    s.on("leaderboard-update", rows => { stateVersion++; setLeaderboard(rows); });
    s.on("quiz-completed", (rows, metadata) => { stateVersion++; setResults(null); setLeaderboard(rows); setStatus("COMPLETED"); setFeedback(""); saveResult(rows, metadata?.completedAt); });
    s.on("session-error", ({ message }) => setConnectionError(message));
    return () => s.disconnect();
  }, [sessionId]);
  useEffect(() => { if (!question?.endsAt || status !== "ACTIVE") return; const id = setInterval(() => setSeconds(Math.max(0, Math.ceil((question.endsAt - Date.now()) / 1000))), 200); return () => clearInterval(id); }, [question, status]);
  function answer(index) {
    if (selected !== null || seconds <= 0 || !socket?.connected) return;
    const currentIndex = question.index;
    setSelected(index); setFeedback("");
    socket.timeout(10000).emit("player:answer", { selectedIndex: index, questionIndex: currentIndex }, (err, r) => {
      if (questionIndex.current !== currentIndex) return;
      if (err || !r?.ok) {
        if (r?.message !== "Answer already submitted") setSelected(null);
        setFeedback(err ? "Could not submit answer. Please retry." : r.message);
      }
    });
  }
  return <Layout role="student" guestName={displayName}><div className="play-wrap">
    {connectionError && <div className="alert" role="alert">{connectionError} <Link to="/join">Return to Join Quiz</Link></div>}
    {approval === "CONNECTING" && !connectionError && <div className="panel center-panel"><h1>Connecting to the room...</h1></div>}
    {approval === "PENDING" && <div className="panel center-panel"><span className="eyebrow">REQUEST SENT</span><h1>Waiting for host approval</h1><p className="muted">The admin will review your request to join.</p><div className="waiting-animation"><Avatar id={avatarId}/></div></div>}
    {approval === "REJECTED" && <div className="panel center-panel"><h1>Request declined</h1><p className="muted">The admin declined your request to join.</p><Link className="button button-primary" to="/join">Return to Join Quiz</Link></div>}
    {approval === "APPROVED" && status === "WAITING" && <div className="panel center-panel"><span className="eyebrow">ACCEPTED</span><h1>Waiting for the admin</h1><p className="muted">The quiz will begin when your host starts the game.</p><div className="waiting-animation"><Avatar id={avatarId}/></div><h2>Joined players ({players.length})</h2><div className="player-chips">{players.map(p => <span key={p._id}><Avatar id={p.avatarId}/>{p.displayName}{p._id === participantId ? " (you)" : ""}</span>)}</div></div>}
    {approval === "APPROVED" && status === "ACTIVE" && <ActiveQuestion question={question} selected={selected} seconds={seconds} answer={answer} feedback={feedback} results={results} revealedSelection={revealedSelection} leaderboard={leaderboard} participantId={participantId} displayName={displayName} avatarId={avatarId}/>}
    {approval === "APPROVED" && status === "COMPLETED" && <div className="panel center-panel final-panel"><span className="eyebrow">QUIZ COMPLETE</span><h1>Nice work!</h1><p>Your final leaderboard</p>{feedback && <div className="alert" role="alert">{feedback}</div>}<Leaderboard rows={leaderboard} participantId={participantId} final/>{user?.role === "student" ? <Link className="button button-primary" to="/student">View your dashboard</Link> : <><Link className="button button-primary" to="/join">Play again</Link><Link className="button button-outline" to="/join">Back to join quiz</Link></>}</div>}
  </div></Layout>;
}
