import { createSubscriptionMandate } from "../services/subscription-mandate.service.js";

export async function createSubscriptionMandateController(req, res, next) {
  try {
    const result = await createSubscriptionMandate({
      organizationId: req.organization.id,
      planCode: req.body.planCode,
      billingInterval: req.body.billingInterval,
      consentAccepted: req.body.consentAccepted,
    });

    return res.status(201).json({
      success: true,
      message: "Autopay mandate authorization link created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
