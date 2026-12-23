import Participant from "../models/Participant.js";

export async function getLeaderboard(sessionId) {
  const players = await Participant.find({ sessionId, approvalStatus: { $nin: ["PENDING", "REJECTED"] } }).sort({ totalScore: -1, joinedAt: 1 }).lean();
  return players.map((p, i) => ({
    participantId: p._id.toString(),
    displayName: p.displayName,
    avatarId: p.avatarId ?? 0,
    totalScore: p.totalScore,
    rank: i + 1
  }));
}
