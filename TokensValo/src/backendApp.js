const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const path = require("path");

const { env } = require("./config/env");
const { errorMiddleware } = require("./middlewares/error.middleware");
const authRoutes = require("./modules/auth/auth.routes");
const matchRoutes = require("./modules/matches/match.routes");
const walletRoutes = require("./modules/wallet/wallet.routes");

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));
  app.use(
    express.static(path.join(__dirname, "..", "public"), {
      etag: false,
      maxAge: 0,
      setHeaders(res) {
        res.setHeader("Cache-Control", "no-store");
      }
    })
  );

  if (env.NODE_ENV !== "test") {
    app.use(morgan("combined"));
  }

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(authRoutes);
  app.use(walletRoutes);
  app.use(matchRoutes);

  app.use((_req, _res, next) => {
    next(Object.assign(new Error("Route not found"), { statusCode: 404, code: "NOT_FOUND" }));
  });

  app.use(errorMiddleware);

  return app;
}

module.exports = { createApp };
