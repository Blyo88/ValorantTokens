const { z } = require("zod");
const { moneyInput } = require("../wallet/wallet.validators");

const uuidParam = z.object({
  id: z.string().uuid()
});

const createMatchSchema = z.object({
  body: z.object({
    entryFee: moneyInput,
    maxParticipants: z.coerce.number().int().min(2).max(10).optional().default(2)
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional()
});

const joinMatchSchema = z.object({
  body: z.object({}).optional(),
  params: uuidParam,
  query: z.object({}).optional()
});

const submitResultSchema = z.object({
  body: z.object({
    winnerUserId: z.string().uuid()
  }),
  params: uuidParam,
  query: z.object({}).optional()
});

module.exports = { createMatchSchema, joinMatchSchema, submitResultSchema };
