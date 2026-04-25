const { randomUUID } = require("crypto");
const { AppError } = require("../../utils/errors");
const { lockWallet } = require("../../utils/locks");
const { requirePositiveMoney } = require("../../utils/money");
const { runSerializable } = require("../../utils/db");
const { prisma } = require("../../config/prisma");
const { createLedgerEntry } = require("../transactions/ledger.service");
const { presentLedgerEntry, presentWallet } = require("./wallet.presenter");

async function getWallet(userId) {
  const wallet = await prisma.wallet.findUnique({ where: { userId } });

  if (!wallet) {
    throw new AppError(404, "Wallet not found", "WALLET_NOT_FOUND");
  }

  return presentWallet(wallet);
}

async function deposit({ userId, amount, referenceId = randomUUID() }) {
  const depositAmount = requirePositiveMoney(amount, "amount");

  return runSerializable(async (tx) => {
    const walletExists = await lockWallet(tx, userId);

    if (!walletExists) {
      throw new AppError(404, "Wallet not found", "WALLET_NOT_FOUND");
    }

    const ledgerEntry = await createLedgerEntry(tx, {
      userId,
      amount: depositAmount,
      type: "DEPOSIT",
      referenceId,
      availableDelta: depositAmount,
      lockedDelta: 0,
      metadata: { source: "mock_deposit" }
    });

    const wallet = await tx.wallet.findUnique({ where: { userId } });

    return {
      wallet: presentWallet(wallet),
      ledgerEntry: presentLedgerEntry(ledgerEntry)
    };
  });
}

module.exports = { deposit, getWallet };
