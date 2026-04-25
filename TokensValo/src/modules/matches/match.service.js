const { env } = require("../../config/env");
const { prisma } = require("../../config/prisma");
const { runSerializable } = require("../../utils/db");
const { AppError } = require("../../utils/errors");
const { lockMatch, lockWallet, lockWallets } = require("../../utils/locks");
const { calculateBps, requirePositiveMoney, serializeMoney } = require("../../utils/money");
const { createLedgerEntry } = require("../transactions/ledger.service");
const { presentLedgerEntry, presentWallet } = require("../wallet/wallet.presenter");
const { presentMatch } = require("./match.presenter");

async function createMatch({ createdBy, entryFee, maxParticipants = 2 }) {
  const normalizedEntryFee = requirePositiveMoney(entryFee, "entryFee");

  const match = await prisma.match.create({
    data: {
      createdBy,
      entryFee: normalizedEntryFee,
      maxParticipants
    },
    include: { participants: true }
  });

  return presentMatch(match);
}

async function joinMatch({ matchId, userId }) {
  return runSerializable(async (tx) => {
    const matchExists = await lockMatch(tx, matchId);

    if (!matchExists) {
      throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
    }

    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: { participants: true }
    });

    if (match.status !== "WAITING") {
      throw new AppError(409, "Match is not open for joining", "MATCH_NOT_JOINABLE");
    }

    if (match.participants.some((participant) => participant.userId === userId)) {
      throw new AppError(409, "User already joined this match", "ALREADY_JOINED");
    }

    if (match.participants.length >= match.maxParticipants) {
      throw new AppError(409, "Match is already full", "MATCH_FULL");
    }

    const walletExists = await lockWallet(tx, userId);

    if (!walletExists) {
      throw new AppError(404, "Wallet not found", "WALLET_NOT_FOUND");
    }

    const wallet = await tx.wallet.findUnique({ where: { userId } });

    if (wallet.availableBalance.lt(match.entryFee)) {
      throw new AppError(409, "Insufficient available balance", "INSUFFICIENT_FUNDS", {
        availableBalance: serializeMoney(wallet.availableBalance),
        entryFee: serializeMoney(match.entryFee)
      });
    }

    const ledgerEntry = await createLedgerEntry(tx, {
      userId,
      amount: match.entryFee,
      type: "ENTRY",
      referenceId: match.id,
      availableDelta: match.entryFee.neg(),
      lockedDelta: match.entryFee,
      metadata: { matchId: match.id }
    });

    await tx.matchParticipant.create({
      data: {
        matchId: match.id,
        userId,
        result: "PENDING"
      }
    });

    const nextParticipantCount = match.participants.length + 1;
    const nextStatus = nextParticipantCount >= match.maxParticipants ? "ONGOING" : "WAITING";

    const updatedMatch = await tx.match.update({
      where: { id: match.id },
      data: {
        prizePool: { increment: match.entryFee },
        status: nextStatus
      },
      include: { participants: true }
    });

    const updatedWallet = await tx.wallet.findUnique({ where: { userId } });

    return {
      match: presentMatch(updatedMatch),
      wallet: presentWallet(updatedWallet),
      ledgerEntry: presentLedgerEntry(ledgerEntry)
    };
  });
}

async function submitResult({ matchId, winnerUserId, submittedBy }) {
  return runSerializable(async (tx) => {
    const matchExists = await lockMatch(tx, matchId);

    if (!matchExists) {
      throw new AppError(404, "Match not found", "MATCH_NOT_FOUND");
    }

    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: { participants: true }
    });

    if (match.createdBy !== submittedBy) {
      throw new AppError(403, "Only the match creator or trusted reporter can submit results", "RESULT_FORBIDDEN");
    }

    if (match.status !== "ONGOING") {
      throw new AppError(409, "Only ongoing matches can be finished", "MATCH_NOT_ONGOING");
    }

    if (match.participants.length < 2) {
      throw new AppError(409, "At least two participants are required to finish a match", "NOT_ENOUGH_PARTICIPANTS");
    }

    const winner = match.participants.find((participant) => participant.userId === winnerUserId);

    if (!winner) {
      throw new AppError(400, "Winner must be a participant in this match", "INVALID_WINNER");
    }

    const lockedWallets = await lockWallets(
      tx,
      match.participants.map((participant) => participant.userId)
    );

    if (lockedWallets.length !== match.participants.length) {
      throw new AppError(409, "Every participant must have a wallet before settlement", "PARTICIPANT_WALLET_MISSING");
    }

    const wallets = await tx.wallet.findMany({
      where: {
        userId: {
          in: match.participants.map((participant) => participant.userId)
        }
      }
    });

    for (const wallet of wallets) {
      if (wallet.lockedBalance.lt(match.entryFee)) {
        throw new AppError(409, "Participant wallet has insufficient locked funds", "LOCKED_FUNDS_MISSING", {
          userId: wallet.userId,
          lockedBalance: serializeMoney(wallet.lockedBalance),
          entryFee: serializeMoney(match.entryFee)
        });
      }
    }

    const platformFee = calculateBps(match.prizePool, env.PLATFORM_FEE_BPS);
    const winnerPayout = match.prizePool.minus(platformFee);
    const ledgerEntries = [];

    for (const participant of match.participants) {
      if (participant.userId === winnerUserId) {
        ledgerEntries.push(
          await createLedgerEntry(tx, {
            userId: participant.userId,
            amount: winnerPayout,
            type: "WIN",
            referenceId: match.id,
            availableDelta: winnerPayout,
            lockedDelta: match.entryFee.neg(),
            metadata: {
              matchId: match.id,
              prizePool: serializeMoney(match.prizePool),
              platformFee: serializeMoney(platformFee)
            }
          })
        );
      } else {
        ledgerEntries.push(
          await createLedgerEntry(tx, {
            userId: participant.userId,
            amount: match.entryFee,
            type: "FEE",
            referenceId: match.id,
            availableDelta: 0,
            lockedDelta: match.entryFee.neg(),
            metadata: {
              matchId: match.id,
              reason: "lost_match_settlement",
              platformFeeBps: env.PLATFORM_FEE_BPS
            }
          })
        );
      }
    }

    await tx.matchParticipant.updateMany({
      where: { matchId: match.id, userId: winnerUserId },
      data: { result: "WIN" }
    });

    await tx.matchParticipant.updateMany({
      where: { matchId: match.id, userId: { not: winnerUserId } },
      data: { result: "LOSE" }
    });

    const updatedMatch = await tx.match.update({
      where: { id: match.id },
      data: {
        status: "FINISHED",
        platformFee,
        finishedAt: new Date()
      },
      include: { participants: true }
    });

    return {
      match: presentMatch(updatedMatch),
      ledgerEntries: ledgerEntries.map(presentLedgerEntry)
    };
  });
}

module.exports = { createMatch, joinMatch, submitResult };
