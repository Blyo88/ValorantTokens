const { serializeMoney } = require("../../utils/money");

function presentWallet(wallet) {
  return {
    id: wallet.id,
    userId: wallet.userId,
    availableBalance: serializeMoney(wallet.availableBalance),
    lockedBalance: serializeMoney(wallet.lockedBalance),
    updatedAt: wallet.updatedAt
  };
}

function presentLedgerEntry(entry) {
  return {
    id: entry.id,
    userId: entry.userId,
    amount: serializeMoney(entry.amount),
    type: entry.type,
    referenceId: entry.referenceId,
    availableDelta: serializeMoney(entry.availableDelta),
    lockedDelta: serializeMoney(entry.lockedDelta),
    metadata: entry.metadata,
    createdAt: entry.createdAt
  };
}

module.exports = { presentLedgerEntry, presentWallet };
