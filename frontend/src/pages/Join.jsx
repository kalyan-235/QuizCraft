import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Layout from "../components/Layout";
import Avatar, { avatarChoices } from "../components/Avatar";
import api from "../services/api";
export default function Join() {
  const [searchParams] = useSearchParams();
  const [gamePin, setGamePin] = useState(searchParams.get("pin") || "");
  const [displayName, setDisplayName] = useState("");
  const [avatarId, setAvatarId] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  // If a PIN was passed via ?pin=... (from invitation), show a note
  const prefilledPin = searchParams.get("pin");

  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const { data } = await api.post("/sessions/join", { gamePin, displayName, avatarId });
      // Handle approval-pending state
      if (data.status === "pending") {
        // Store partial info and go to waiting page
        sessionStorage.setItem("quizcraft_player", JSON.stringify({ ...data, approvalStatus: "PENDING" }));
        navigate(`/play/${data.sessionId}`);
        return;
      }
      sessionStorage.setItem("quizcraft_player", JSON.stringify(data));
      navigate(`/play/${data.sessionId}`);
    } catch(e) { setError(e.response?.data?.message || "Could not join room"); }
    finally { setBusy(false); }
  }

  return <Layout role="student"><div className="join-wrap"><div className="join-card">
    <span className="eyebrow">READY TO PLAY?</span>
    <h1>Join a live quiz</h1>
    {prefilledPin
      ? <p className="invitation-hint">🎉 You've been invited! PIN is pre-filled — enter your name and pick an avatar to join.</p>
      : <p>Enter the six-digit game PIN shared by your admin.</p>
    }
    <form onSubmit={submit} className="form-stack">
      <label>Game PIN
        <input className="pin-input" inputMode="numeric" maxLength="6" value={gamePin}
          onChange={e => setGamePin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          required placeholder="000000"/>
      </label>
      <label>Your nickname
        <input value={displayName} onChange={e => setDisplayName(e.target.value)} required maxLength="40" placeholder="Enter your name"/>
      </label>
      <div className="join-preview" aria-hidden="true">
        <Avatar id={avatarId} className="join-preview-avatar"/>
        <span>{(avatarChoices.find(avatar => avatar.id === avatarId) || avatarChoices[0]).name}</span>
      </div>
      <fieldset className="avatar-picker"><legend>Choose your avatar</legend>
        <div className="avatar-options">{avatarChoices.map(avatar => <button key={avatar.id} type="button" className={`avatar-choice ${avatarId === avatar.id ? "is-selected" : ""}`} onClick={() => setAvatarId(avatar.id)} aria-label={avatar.name} aria-pressed={avatarId === avatar.id}><Avatar id={avatar.id}/></button>)}</div>
      </fieldset>
      {error && <div className="alert">{error}</div>}
      <button disabled={busy || gamePin.length !== 6} className="button button-primary button-full">{busy ? "Joining..." : "Join game"}</button>
    </form>
  </div></div></Layout>;
}
