import { z } from "zod";

export const createOrganizationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Organization name must contain at least 2 characters")
      .max(150, "Organization name cannot exceed 150 characters"),
  })
  .strict();

export const updateOrganizationCategoriesSchema = z
  .object({
    primaryCategory: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "Invalid primary category ID"),

    additionalCategories: z
      .array(
        z.string().regex(/^[a-f\d]{24}$/i, "Invalid additional category ID"),
      )
      .max(30, "Cannot add more than 30 additional categories"),
  })
  .strict();

export const updateOrganizationProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Organization name must contain at least 2 characters")
      .max(150, "Organization name cannot exceed 150 characters")
      .optional(),

    email: z
      .string()
      .trim()
      .email("Invalid organization email")
      .max(254, "Organization email cannot exceed 254 characters")
      .optional(),

    phone: z
      .string()
      .trim()
      .max(20, "Phone number cannot exceed 20 characters")
      .optional(),

    address: z
      .object({
        street: z.string().trim().max(150).optional(),
        city: z.string().trim().max(100).optional(),
        state: z.string().trim().max(100).optional(),
        postalCode: z.string().trim().max(20).optional(),
        country: z.string().trim().max(100).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one profile field must be provided",
  });

export const updateOrganizationSettingsSchema = z
  .object({
    locale: z
      .string()
      .trim()
      .min(2, "Locale is required")
      .max(100, "Locale cannot exceed 100 characters")
      .refine((locale) => {
        try {
          return Intl.getCanonicalLocales(locale).length === 1;
        } catch {
          return false;
        }
      }, "Invalid BCP 47 locale")
      .transform((locale) => Intl.getCanonicalLocales(locale)[0])
      .optional(),

    timezone: z
      .string()
      .trim()
      .min(1, "Timezone is required")
      .max(100, "Timezone cannot exceed 100 characters")
      .refine((timezone) => {
        try {
          new Intl.DateTimeFormat("en-US", {
            timeZone: timezone,
          });

          return true;
        } catch {
          return false;
        }
      }, "Invalid IANA timezone")
      .transform((timezone) => {
        return new Intl.DateTimeFormat("en-US", {
          timeZone: timezone,
        }).resolvedOptions().timeZone;
      })
      .optional(),

    dateFormat: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]).optional(),

    timeFormat: z.enum(["12h", "24h"]).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one setting must be provided",
  });

export const updateOrganizationMemberRoleSchema = z
  .object({
    role: z.enum(["owner", "manager", "sales_staff"]),
  })
  .strict();

export const updateOrganizationMemberStatusSchema = z
  .object({
    status: z.enum(["active", "suspended"]),
  })
  .strict();

export const organizationMemberParamsSchema = z
  .object({
    organizationId: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "Invalid organization ID"),
    membershipId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid membership ID"),
  })
  .strict();

export const createOrganizationInvitationSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Invalid invitation email")
      .max(254, "Email cannot exceed 254 characters"),

    role: z.enum(["manager", "sales_staff"], {
      error: "Role must be manager or sales_staff",
    }),
  })
  .strict();

export const acceptOrganizationInvitationSchema = z
  .object({
    token: z
      .string()
      .length(43, "Invalid invitation token")
      .regex(/^[A-Za-z0-9_-]{43}$/, "Invalid invitation token"),
  })
  .strict();

export const organizationInvitationParamsSchema = z
  .object({
    organizationId: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "Invalid organization ID"),

    invitationId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid invitation ID"),
  })
  .strict();
