import Avatar from "./Avatar";

function ScoreRow({ row, participantId }) {
  const isYou = row.participantId === participantId;
  return <div className={`score-row ${isYou ? "is-you" : ""}`}>
    <span className="score-rank rank-chip">#{row.rank}</span><Avatar id={row.avatarId}/><b>{row.displayName}{isYou ? " (you)" : ""}</b>
    <span className="score-value"><strong>{row.totalScore} pts</strong>{typeof row.pointsEarned === "number" && <small>+{row.pointsEarned} this question</small>}</span>
  </div>;
}

export default function Leaderboard({ rows, participantId, final = false }) {
  const me = rows.find(row => row.participantId === participantId);
  if (!rows.length) return <p className="muted">No players yet.</p>;
  if (!final) return <div className="scoreboard">{rows.map(row => <ScoreRow key={row.participantId} row={row} participantId={participantId}/>)}</div>;
  return <div className="final-board">
    <div className="confetti" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <span key={i} style={{ "--left": `${(i * 43) % 100}%`, "--delay": `${(i % 7) * -0.5}s`, "--color": ["#fbbf24", "#f472b6", "#60a5fa", "#34d399", "#f97316", "#c084fc"][i % 6] }}/>)}</div>
    <div className="winner-banner"><h2>Congratulations, {rows[0].displayName}!</h2>
    <p className="muted">Quiz winner · {rows[0].totalScore} points</p></div>
    {me && <p className="your-position">Your position: #{me.rank} · {me.totalScore} pts</p>}
    <div className="podium">{rows.slice(0, 3).map(row => <div className={`podium-card podium-${row.rank} ${row.participantId === participantId ? "is-you" : ""}`} key={row.participantId}>
      <Avatar id={row.avatarId}/><span className="podium-rank">#{row.rank}</span><span className="podium-medal">{row.rank === 1 ? "Gold" : row.rank === 2 ? "Silver" : "Bronze"}</span><b>{row.displayName}</b><strong>{row.totalScore} pts</strong>
    </div>)}</div>
    {rows.length > 3 && <><h3>Runners-up</h3><div className="scoreboard">{rows.slice(3).map(row => <ScoreRow key={row.participantId} row={row} participantId={participantId}/>)}</div></>}
  </div>;
}
