import { z } from "zod";

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters")
      .max(100, "Name cannot exceed 100 characters"),

    email: z
      .string()
      .trim()
      .email("Please provide a valid email address")
      .max(254, "Email cannot exceed 254 characters"),

    password: z
      .string()
      .min(8, "Password must contain at least 8 characters")
      .max(72, "Password cannot exceed 72 characters"),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Please provide a valid email address")
      .max(254, "Email cannot exceed 254 characters"),

    password: z
      .string()
      .min(1, "Password is required")
      .max(72, "Password cannot exceed 72 characters"),
  })
  .strict();

export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().min(1, "Refresh token is required"),
  })
  .strict();

export const sendEmailVerificationSchema = z.object({}).strict();

export const verifyEmailSchema = z
  .object({
    token: z
      .string()
      .length(43, "Invalid verification token")
      .regex(/^[A-Za-z0-9_-]{43}$/, "Invalid verification token"),
  })
  .strict();

export const googleLoginSchema = z
  .object({
    idToken: z
      .string()
      .min(1, "Google ID token is required")
      .max(8192, "Google ID token is too large"),
  })
  .strict();

export const passwordResetRequestSchema = z
  .object({
    email: z.string().trim().email().max(254),
  })
  .strict();

export const passwordResetVerifySchema = z
  .object({
    email: z.string().trim().email().max(254),
    code: z.string().regex(/^\d{6}$/),
  })
  .strict();

export const passwordResetCompleteSchema = z
  .object({
    resetToken: z.string().min(40).max(100),
    newPassword: z.string().min(8).max(72),
  })
  .strict();
