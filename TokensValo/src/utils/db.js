const { Prisma } = require("@prisma/client");
const { prisma } = require("../config/prisma");

const RETRYABLE_PRISMA_CODES = new Set(["P2034"]);
const RETRYABLE_DATABASE_CODES = new Set(["40001", "40P01"]);

function isRetryableTransactionError(error) {
  return (
    RETRYABLE_PRISMA_CODES.has(error?.code) ||
    RETRYABLE_DATABASE_CODES.has(error?.meta?.code) ||
    RETRYABLE_DATABASE_CODES.has(error?.cause?.code)
  );
}

async function runSerializable(callback, attempts = 3) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await prisma.$transaction(callback, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 5000,
        timeout: 10000
      });
    } catch (error) {
      lastError = error;
      if (!isRetryableTransactionError(error) || attempt === attempts) {
        throw error;
      }
    }
  }

  throw lastError;
}

module.exports = { runSerializable };
