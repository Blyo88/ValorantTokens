const { AppError } = require("../../utils/errors");
const { serializeMoney, toMoney } = require("../../utils/money");

async function createLedgerEntry(
  tx,
  { userId, amount, type, referenceId, availableDelta = 0, lockedDelta = 0, metadata = undefined }
) {
  const normalizedAmount = toMoney(amount, "amount");
  const normalizedAvailableDelta = toMoney(availableDelta, "availableDelta");
  const normalizedLockedDelta = toMoney(lockedDelta, "lockedDelta");

  if (normalizedAmount.lte(0)) {
    throw new AppError(400, "Ledger amount must be greater than zero", "INVALID_LEDGER_AMOUNT");
  }

  if (normalizedAvailableDelta.eq(0) && normalizedLockedDelta.eq(0)) {
    throw new AppError(400, "Ledger entry must change available or locked balance", "INVALID_LEDGER_DELTA");
  }

  const entry = await tx.ledger.create({
    data: {
      userId,
      amount: normalizedAmount,
      type,
      referenceId,
      availableDelta: normalizedAvailableDelta,
      lockedDelta: normalizedLockedDelta,
      metadata
    }
  });

  const wallet = await tx.wallet.update({
    where: { userId },
    data: {
      availableBalance: { increment: normalizedAvailableDelta },
      lockedBalance: { increment: normalizedLockedDelta }
    }
  });

  if (wallet.availableBalance.lt(0) || wallet.lockedBalance.lt(0)) {
    throw new AppError(409, "Wallet balance would become negative", "INSUFFICIENT_FUNDS", {
      availableBalance: serializeMoney(wallet.availableBalance),
      lockedBalance: serializeMoney(wallet.lockedBalance)
    });
  }

  return entry;
}

module.exports = { createLedgerEntry };
