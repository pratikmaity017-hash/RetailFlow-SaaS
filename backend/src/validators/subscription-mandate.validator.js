import { z } from "zod";

export const createSubscriptionMandateSchema = z
  .object({
    planCode: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(50)
      .regex(/^[a-z0-9_-]+$/),

    billingInterval: z.enum(["monthly", "quarterly", "yearly"]),

    // Must be explicitly accepted by the customer.
    consentAccepted: z.literal(true),
  })
  .strict();
