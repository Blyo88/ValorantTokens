const express = require("express");
const { requireAuth } = require("../../middlewares/auth.middleware");
const { validate } = require("../../middlewares/validate.middleware");
const { asyncHandler } = require("../../utils/async-handler");
const { deposit, getWallet } = require("./wallet.service");
const { depositSchema } = require("./wallet.validators");

const router = express.Router();

router.get(
  "/wallet",
  requireAuth,
  asyncHandler(async (req, res) => {
    const wallet = await getWallet(req.user.id);
    res.json({ wallet });
  })
);

router.post(
  "/deposit",
  requireAuth,
  validate(depositSchema),
  asyncHandler(async (req, res) => {
    const result = await deposit({
      userId: req.user.id,
      amount: req.validated.body.amount,
      referenceId: req.validated.body.referenceId
    });

    res.status(201).json(result);
  })
);

module.exports = router;
