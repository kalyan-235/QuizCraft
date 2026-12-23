import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import api from "../services/api";
export default function Join() {
  const [gamePin, setGamePin] = useState(""); const [displayName, setDisplayName] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const navigate = useNavigate();
  async function submit(e) { e.preventDefault(); setError(""); setBusy(true); try { const { data } = await api.post("/sessions/join", { gamePin, displayName }); sessionStorage.setItem("quizcraft_player", JSON.stringify(data)); navigate(`/play/${data.sessionId}`); } catch(e) { setError(e.response?.data?.message || "Could not join room"); } finally { setBusy(false); } }
  return <Layout role="student"><div className="join-wrap"><div className="join-card"><span className="eyebrow">READY TO PLAY?</span><h1>Join a live quiz</h1><p>Enter the six-digit game PIN shared by your teacher.</p><form onSubmit={submit} className="form-stack"><label>Game PIN<input className="pin-input" inputMode="numeric" maxLength="6" value={gamePin} onChange={e => setGamePin(e.target.value.replace(/\D/g, "").slice(0, 6))} required placeholder="000000"/></label><label>Your nickname<input value={displayName} onChange={e => setDisplayName(e.target.value)} required maxLength="40" placeholder="Enter your name"/></label>{error && <div className="alert">{error}</div>}<button disabled={busy || gamePin.length !== 6} className="button button-primary button-full">{busy ? "Joining..." : "Join game"}</button></form></div></div></Layout>;
}
