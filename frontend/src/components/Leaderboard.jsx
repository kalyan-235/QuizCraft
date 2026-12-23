export default function Leaderboard({ rows, participantId, final = false }) {
  const me = rows.find(row => row.participantId === participantId);
  return <>
    {final && me && <p className="your-position">Your position: #{me.rank} · {me.totalScore} pts</p>}
    {final && rows.length > 0 && <div className="winners">
      {rows.slice(0, 3).map(row => <div className={`winner ${row.participantId === participantId ? "is-you" : ""}`} key={row.participantId}>
        <span>#{row.rank}</span><b>{row.displayName}</b><strong>{row.totalScore} pts</strong>
      </div>)}
    </div>}
    {(final ? rows.slice(3) : rows).map(row => <div className={`leader-row ${row.participantId === participantId ? "is-you" : ""}`} key={row.participantId}>
      <b>#{row.rank} {row.displayName}{row.participantId === participantId ? " (you)" : ""}</b><strong>{row.totalScore} pts</strong>
    </div>)}
    {!rows.length && <p className="muted">No players yet.</p>}
  </>;
}
