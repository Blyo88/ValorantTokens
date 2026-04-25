const { z } = require("zod");

const moneyInput = z.union([z.string(), z.number()]).refine((value) => {
  try {
    const stringValue = String(value);
    return /^\d+(\.\d{1,4})?$/.test(stringValue) && Number(stringValue) > 0;
  } catch (_error) {
    return false;
  }
}, "Must be a positive decimal amount with up to 4 decimal places");

const depositSchema = z.object({
  body: z.object({
    amount: moneyInput,
    referenceId: z.string().trim().min(1).max(64).optional()
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional()
});

module.exports = { depositSchema, moneyInput };
