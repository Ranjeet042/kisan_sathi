import { Router } from "express";
import { z } from "zod";
import { authOptional } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getLoanRecommendation } from "../services/loan.service.js";
import { Loan } from "../models/Loan.js";

const r = Router();

const loanSchema = z.object({
  landArea: z.coerce.number().positive(),
  annualIncome: z.coerce.number().positive(),
  loanAmount: z.coerce.number().positive(),
  purpose: z.string(),
});

// Check Loan Eligibility
r.post(
  "/check",
  authOptional,
  asyncHandler(async (req, res) => {
    const input = loanSchema.parse(req.body);

    const result = getLoanRecommendation(input);

    await Loan.create({
      user: req.userId || null,
      landArea: input.landArea,
      annualIncome: input.annualIncome,
      loanAmount: input.loanAmount,
      purpose: input.purpose,
      category: result.category,
      scheme: result.scheme,
      interest: result.interest,
      repayment: result.repayment,
      eligible: result.eligible,
    });

    res.json(result);
  })
);

// Loan History
r.get(
  "/history",
  authOptional,
  asyncHandler(async (req, res) => {
    const loans = await Loan.find({
      user: req.userId || null,
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      history: loans,
    });
  })
);

export default r;