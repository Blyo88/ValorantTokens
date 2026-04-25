const { Prisma } = require("@prisma/client");
const { AppError } = require("./errors");

const Decimal = Prisma.Decimal;
const MONEY_SCALE = 4;

function toMoney(value, field = "amount") {
  let decimal;

  try {
    decimal = new Decimal(value);
  } catch (_error) {
    throw new AppError(400, `${field} must be a valid decimal amount`, "INVALID_MONEY");
  }

  if (!decimal.isFinite()) {
    throw new AppError(400, `${field} must be finite`, "INVALID_MONEY");
  }

  if (decimal.decimalPlaces() > MONEY_SCALE) {
    throw new AppError(400, `${field} supports at most ${MONEY_SCALE} decimal places`, "INVALID_MONEY");
  }

  return decimal.toDecimalPlaces(MONEY_SCALE);
}

function requirePositiveMoney(value, field = "amount") {
  const amount = toMoney(value, field);

  if (amount.lte(0)) {
    throw new AppError(400, `${field} must be greater than zero`, "INVALID_MONEY");
  }

  return amount;
}

function calculateBps(amount, basisPoints) {
  return toMoney(amount, "amount")
    .mul(new Decimal(basisPoints))
    .div(10000)
    .toDecimalPlaces(MONEY_SCALE, Decimal.ROUND_HALF_UP);
}

function serializeMoney(value) {
  return new Decimal(value).toFixed(MONEY_SCALE);
}

module.exports = {
  Decimal,
  MONEY_SCALE,
  calculateBps,
  requirePositiveMoney,
  serializeMoney,
  toMoney
};
