const { prisma } = require("../config/prisma");
const { AppError } = require("../utils/errors");
const { verifyAccessToken } = require("../utils/jwt");

async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;

    if (!token) {
      throw new AppError(401, "Missing bearer token", "UNAUTHENTICATED");
    }

    let payload;

    try {
      payload = verifyAccessToken(token);
    } catch (_error) {
      throw new AppError(401, "Invalid bearer token", "UNAUTHENTICATED");
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });

    if (!user) {
      throw new AppError(401, "Invalid bearer token", "UNAUTHENTICATED");
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { requireAuth };
