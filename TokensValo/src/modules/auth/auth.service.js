const bcrypt = require("bcryptjs");
const { Prisma } = require("@prisma/client");
const { env } = require("../../config/env");
const { prisma } = require("../../config/prisma");
const { AppError } = require("../../utils/errors");
const { signAccessToken } = require("../../utils/jwt");
const { presentUser } = require("../users/user.presenter");

async function register({ username, email, password }) {
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        username,
        email: email.toLowerCase(),
        passwordHash,
        wallet: {
          create: {}
        }
      }
    });

    return {
      user: presentUser(user),
      token: signAccessToken(user)
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "Username or email already exists", "USER_EXISTS");
    }

    throw error;
  }
}

async function login({ email, password }) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() }
  });

  if (!user) {
    throw new AppError(401, "Invalid credentials", "INVALID_CREDENTIALS");
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash);

  if (!validPassword) {
    throw new AppError(401, "Invalid credentials", "INVALID_CREDENTIALS");
  }

  return {
    user: presentUser(user),
    token: signAccessToken(user)
  };
}

module.exports = { login, register };
