import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import { createSocket } from "../socket/socket";
import QuestionOptions from "../components/QuestionOptions";
import QuestionResults from "../components/QuestionResults";
import Leaderboard from "../components/Leaderboard";
export default function Play() {
  const { sessionId } = useParams(); const [question, setQuestion] = useState(null); const [socket, setSocket] = useState(null);
  const [selected, setSelected] = useState(null); const [feedback, setFeedback] = useState(""); const [connectionError, setConnectionError] = useState(""); const [approval, setApproval] = useState("CONNECTING"); const [players, setPlayers] = useState([]); const [participantId, setParticipantId] = useState(""); const [results, setResults] = useState(null); const [leaderboard, setLeaderboard] = useState([]); const [status, setStatus] = useState("WAITING"); const [seconds, setSeconds] = useState(0);
  const questionIndex = useRef(null);
  useEffect(() => {
    const player = JSON.parse(sessionStorage.getItem("quizcraft_player") || "null");
    if (!player || player.sessionId !== sessionId) { setConnectionError("Player session missing. Return to Join Quiz."); return; }
    setParticipantId(player.participantId);
    const s = createSocket(); setSocket(s);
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
          if (r.leaderboard) setLeaderboard(r.leaderboard);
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
    s.on("player-approved", p => { stateVersion++; setPlayers(old => old.some(item => item._id === p._id) ? old : [...old, p]); });
    s.on("quiz-started", () => { stateVersion++; setStatus("ACTIVE"); });
    s.on("new-question", q => { stateVersion++; questionIndex.current = q.index; setQuestion(q); setSelected(null); setFeedback(""); setSeconds(Math.max(0, Math.ceil((q.endsAt - Date.now()) / 1000))); setStatus("ACTIVE"); });
    s.on("question-ended", data => { stateVersion++; setResults(data); setFeedback("Time is up."); });
    s.on("leaderboard-update", rows => { stateVersion++; setLeaderboard(rows); });
    s.on("quiz-completed", rows => { stateVersion++; setLeaderboard(rows); setStatus("COMPLETED"); });
    s.on("session-error", ({ message }) => setConnectionError(message));
    return () => s.disconnect();
  }, [sessionId]);
  useEffect(() => { if (!question?.endsAt || status !== "ACTIVE") return; const id = setInterval(() => setSeconds(Math.max(0, Math.ceil((question.endsAt - Date.now()) / 1000))), 200); return () => clearInterval(id); }, [question, status]);
  function answer(index) {
    if (selected !== null || seconds <= 0 || !socket?.connected) return;
    const currentIndex = question.index;
    setSelected(index);
    socket.timeout(10000).emit("player:answer", { selectedIndex: index, questionIndex: currentIndex }, (err, r) => {
      if (questionIndex.current !== currentIndex) return;
      if (err || !r?.ok) {
        if (r?.message !== "Answer already submitted") setSelected(null);
        setFeedback(err ? "Could not submit answer. Please retry." : r.message);
      } else setFeedback("Answer submitted. Results will appear when time is up.");
    });
  }
  return <Layout role="student"><div className="play-wrap">
    {connectionError && <div className="alert" role="alert">{connectionError} <Link to="/join">Return to Join Quiz</Link></div>}
    {approval === "CONNECTING" && !connectionError && <div className="panel center-panel"><h1>Connecting to the room...</h1></div>}
    {approval === "PENDING" && <div className="panel center-panel"><span className="eyebrow">REQUEST SENT</span><h1>Waiting for host approval</h1><p className="muted">Your teacher will accept your request to join.</p><div className="waiting-animation">Q</div></div>}
    {approval === "REJECTED" && <div className="panel center-panel"><h1>Request declined</h1><p className="muted">Your teacher declined your request to join.</p><Link className="button button-primary" to="/join">Return to Join Quiz</Link></div>}
    {approval === "APPROVED" && status === "WAITING" && <div className="panel center-panel"><span className="eyebrow">ACCEPTED</span><h1>Waiting for the teacher</h1><p className="muted">The quiz will begin when your host starts the game.</p><div className="waiting-animation">Q</div><h2>Joined players ({players.length})</h2><div className="player-chips">{players.map(p => <span key={p._id}>{p.displayName}{p._id === participantId ? " (you)" : ""}</span>)}</div></div>}
    {approval === "APPROVED" && question && status !== "COMPLETED" && <div className="panel game-panel"><div className="game-top"><span>QUESTION {question.index + 1} / {question.total}</span><span className={`timer ${seconds <= 5 ? "timer-warning" : ""}`}>{seconds}s</span></div><h1>{question.text}</h1>{question.imageUrl && <img className="game-image" src={question.imageUrl} alt="Question"/>}<QuestionOptions options={question.options} selected={selected} onSelect={answer} disabled={selected !== null || seconds <= 0}/>{feedback && <div className="feedback">{feedback}</div>}</div>}
    {approval === "APPROVED" && status === "COMPLETED" && <div className="panel center-panel"><span className="eyebrow">QUIZ COMPLETE</span><h1>Nice work!</h1><p>Your final leaderboard</p><Leaderboard rows={leaderboard} participantId={participantId} final/></div>}
    {approval === "APPROVED" && <QuestionResults results={results}/>}
  </div></Layout>;
}
