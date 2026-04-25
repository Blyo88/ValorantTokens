const { z } = require("zod");

const registerSchema = z.object({
  body: z.object({
    username: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9_]+$/),
    email: z.string().trim().email().max(255),
    password: z.string().min(8).max(128)
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional()
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email().max(255),
    password: z.string().min(1).max(128)
  }),
  params: z.object({}).optional(),
  query: z.object({}).optional()
});

module.exports = { loginSchema, registerSchema };
