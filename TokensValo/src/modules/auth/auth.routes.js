const express = require("express");
const { asyncHandler } = require("../../utils/async-handler");
const { validate } = require("../../middlewares/validate.middleware");
const { login, register } = require("./auth.service");
const { loginSchema, registerSchema } = require("./auth.validators");

const router = express.Router();

router.post(
  "/register",
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await register(req.validated.body);
    res.status(201).json(result);
  })
);

router.post(
  "/login",
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await login(req.validated.body);
    res.json(result);
  })
);

module.exports = router;
