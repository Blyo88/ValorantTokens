const express = require("express");
const { requireAuth } = require("../../middlewares/auth.middleware");
const { validate } = require("../../middlewares/validate.middleware");
const { asyncHandler } = require("../../utils/async-handler");
const { createMatch, joinMatch, submitResult } = require("./match.service");
const { createMatchSchema, joinMatchSchema, submitResultSchema } = require("./match.validators");

const router = express.Router();

router.post(
  "/matches",
  requireAuth,
  validate(createMatchSchema),
  asyncHandler(async (req, res) => {
    const match = await createMatch({
      createdBy: req.user.id,
      entryFee: req.validated.body.entryFee,
      maxParticipants: req.validated.body.maxParticipants
    });

    res.status(201).json({ match });
  })
);

router.post(
  "/matches/:id/join",
  requireAuth,
  validate(joinMatchSchema),
  asyncHandler(async (req, res) => {
    const result = await joinMatch({
      matchId: req.validated.params.id,
      userId: req.user.id
    });

    res.status(201).json(result);
  })
);

router.post(
  "/matches/:id/result",
  requireAuth,
  validate(submitResultSchema),
  asyncHandler(async (req, res) => {
    const result = await submitResult({
      matchId: req.validated.params.id,
      winnerUserId: req.validated.body.winnerUserId,
      submittedBy: req.user.id
    });

    res.json(result);
  })
);

module.exports = router;
