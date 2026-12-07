import { z } from "zod";

export const lifecycleRecoverySchema = z
  .object({
    token: z
      .string()
      .min(32, "Invalid recovery token")
      .max(200, "Invalid recovery token")
      .regex(/^[a-f0-9]+$/i, "Invalid recovery token"),
  })
  .strict();

export const lifecycleReauthenticationSchema = z.discriminatedUnion("method", [
  z
    .object({
      method: z.literal("password"),
      password: z.string().min(1).max(256),
    })
    .strict(),

  z
    .object({
      method: z.literal("google"),
      idToken: z.string().min(1).max(10000),
    })
    .strict(),
]);

export const lifecycleOrganizationParamsSchema = z
  .object({
    organizationId: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "Invalid organization ID"),
  })
  .strict();
