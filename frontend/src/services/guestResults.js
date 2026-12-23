const storageKey = "quizcraft_guest_results";

export function readGuestResults() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return [];
  const results = JSON.parse(raw);
  if (!Array.isArray(results)) throw new Error("Guest results are not in the expected format.");
  return results;
}

export function saveGuestResult(player, leaderboard, completedAt) {
  if (player.accountId) return;
  const entry = leaderboard.find(row => row.participantId === player.participantId);
  if (!entry) throw new Error("Your score was not found on the final leaderboard.");
  const results = readGuestResults().filter(result => result.sessionId !== player.sessionId || result.participantId !== player.participantId);
  results.unshift({ sessionId: player.sessionId, participantId: player.participantId, title: player.quizTitle || `Quiz · PIN ${player.gamePin}`, completedAt: completedAt || null, score: entry.totalScore, rank: entry.rank });
  localStorage.setItem(storageKey, JSON.stringify(results.slice(0, 50)));
}
