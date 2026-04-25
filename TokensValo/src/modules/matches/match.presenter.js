const { serializeMoney } = require("../../utils/money");

function presentParticipant(participant) {
  return {
    id: participant.id,
    matchId: participant.matchId,
    userId: participant.userId,
    result: participant.result,
    joinedAt: participant.joinedAt
  };
}

function presentMatch(match) {
  return {
    id: match.id,
    entryFee: serializeMoney(match.entryFee),
    prizePool: serializeMoney(match.prizePool),
    platformFee: serializeMoney(match.platformFee),
    status: match.status,
    maxParticipants: match.maxParticipants,
    createdBy: match.createdBy,
    createdAt: match.createdAt,
    finishedAt: match.finishedAt,
    participants: match.participants?.map(presentParticipant)
  };
}

module.exports = { presentMatch, presentParticipant };
