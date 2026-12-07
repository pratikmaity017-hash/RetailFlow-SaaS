import mongoose from "mongoose";
import LifecycleOutbox from "../models/lifecycle-outbox.model.js";
import { encryptLifecyclePayload } from "../utils/lifecycle-encryption.util.js";
import crypto from "node:crypto";

import User from "../models/user.model.js";
import Organization from "../models/organization.model.js";
import Membership from "../models/membership.model.js";
import RefreshSession from "../models/refresh-session.model.js";
import LifecycleEvent from "../models/lifecycle-event.model.js";
import LifecycleToken from "../models/lifecycle-token.model.js";
import AuthIdentity from "../models/auth-identity.model.js";
import { verifyGoogleIdToken } from "../utils/google-id-token.util.js";
import { comparePassword } from "../utils/password.util.js";

import { env } from "../config/env.js";

import { createLifecycleRecoveryTemplate } from "../templates/lifecycle-recovery.template.js";
import { createServiceError } from "../utils/service-error.util.js";

async function verifyLifecycleReauthentication({ userId, reauthentication }) {
  const user = await User.findById(userId).select("+passwordHash");

  if (!user || user.status !== "active") {
    throw createServiceError(
      403,
      "ACCOUNT_DISABLED",
      "Your account is not active.",
    );
  }

  if (reauthentication?.method === "password") {
    if (!user.passwordHash) {
      throw createServiceError(
        401,
        "REAUTHENTICATION_FAILED",
        "Password verification is unavailable for this account. Use a linked Google account if available.",
      );
    }

    const valid = await comparePassword(
      reauthentication.password,
      user.passwordHash,
    );

    if (!valid) {
      throw createServiceError(
        401,
        "REAUTHENTICATION_FAILED",
        "Re-authentication failed.",
      );
    }

    return;
  }

  if (reauthentication?.method === "google") {
    const googleProfile = await verifyGoogleIdToken(reauthentication.idToken);

    const linkedIdentity = await AuthIdentity.findOne({
      user: userId,
      provider: "google",
      providerSubject: googleProfile.providerSubject,
      status: "active",
    });

    if (!linkedIdentity) {
      throw createServiceError(
        401,
        "REAUTHENTICATION_FAILED",
        "This Google account is not linked to your account.",
      );
    }

    await AuthIdentity.updateOne(
      { _id: linkedIdentity._id, user: userId, status: "active" },
      { $set: { lastUsedAt: new Date() } },
    );

    return;
  }

  throw createServiceError(
    400,
    "REAUTHENTICATION_REQUIRED",
    "Valid password or Google re-authentication is required.",
  );
}

const RECOVERY_WINDOW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function hashLifecycleToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function createRecoveryToken() {
  return crypto.randomBytes(48).toString("hex");
}

function getRecoveryExpiry() {
  return new Date(Date.now() + RECOVERY_WINDOW_DAYS * DAY_MS);
}

function getRequestMetadata(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get("user-agent") || "",
  };
}

async function recordLifecycleEvent({
  user,
  organization = null,
  actor = null,
  eventType,
  metadata = {},
  ipAddress,
  userAgent,
  session,
}) {
  const event = {
    user,
    organization,
    actor,
    eventType,
    metadata,
    ipAddress,
    userAgent,
  };

  if (session) {
    await LifecycleEvent.create([event], { session });
    return;
  }

  await LifecycleEvent.create(event);
}

async function queueRecoveryEmail({
  user,
  organization = null,
  purpose,
  eventType,
  actionLabel,
  resourceName,
  recoveryPath,
  expiresAt,
  session,
}) {
  const rawToken = createRecoveryToken();
  const tokenHash = hashLifecycleToken(rawToken);

  const [lifecycleToken] = await LifecycleToken.create(
    [
      {
        user: user._id,
        organization: organization?._id || null,
        tokenHash,
        purpose,
        expiresAt,
      },
    ],
    { session },
  );

  const recoveryUrl = new URL(recoveryPath, env.FRONTEND_URL);
  recoveryUrl.hash = new URLSearchParams({ token: rawToken }).toString();

  const email = createLifecycleRecoveryTemplate({
    name: user.name,
    resourceName,
    actionLabel,
    recoveryUrl: recoveryUrl.toString(),
    expiresAt,
  });

  const encryptedPayload = encryptLifecyclePayload({
    to: user.email,
    ...email,
  });

  await LifecycleOutbox.create(
    [
      {
        lifecycleToken: lifecycleToken._id,
        user: user._id,
        organization: organization?._id || null,
        eventType,
        encryptedPayload,
      },
    ],
    { session },
  );

  return lifecycleToken;
}

async function ensureNoOwnedOrganizations(userId, session) {
  const ownedMemberships = await Membership.find({
    user: userId,
    role: "owner",
    status: "active",
  })
    .select("organization")
    .session(session)
    .lean();

  if (ownedMemberships.length > 0) {
    throw createServiceError(
      409,
      "ACCOUNT_OWNS_ACTIVE_ORGANIZATIONS",
      "Transfer ownership or resolve your owned organizations before deactivating or deleting this account.",
    );
  }
}

async function revokeAllUserSessions(userId, session) {
  await RefreshSession.updateMany(
    {
      user: userId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
    { session },
  );
}

function assertActiveUser(user) {
  if (!user || user.status !== "active" || user.lifecycle?.state !== "active") {
    throw createServiceError(
      409,
      "ACCOUNT_NOT_ACTIVE",
      "This account is not active.",
    );
  }
}

function assertActiveOrganization(organization) {
  if (
    !organization ||
    organization.status !== "active" ||
    organization.lifecycle?.state !== "active"
  ) {
    throw createServiceError(
      409,
      "ORGANIZATION_NOT_ACTIVE",
      "This organization is not active.",
    );
  }
}

// --------------------------------------------------
// ACCOUNT LIFECYCLE
// --------------------------------------------------

export async function deactivateAccount({ userId, req, reauthentication }) {
  await verifyLifecycleReauthentication({ userId, reauthentication });

  const now = new Date();
  const expiresAt = getRecoveryExpiry();
  const metadata = getRequestMetadata(req);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);

      assertActiveUser(user);
      await ensureNoOwnedOrganizations(userId, session);

      user.status = "disabled";
      user.lifecycle = {
        ...user.lifecycle?.toObject?.(),
        state: "deactivated",
        requestedAt: now,
        scheduledFor: null,
        deactivatedAt: now,
      };

      await user.save({ session });

      await revokeAllUserSessions(userId, session);

      await queueRecoveryEmail({
        user,
        purpose: "account_restore",
        eventType: "account.deactivated",
        actionLabel: "Account deactivation",
        resourceName: "Account",
        recoveryPath: "/account-recovery",
        expiresAt,
        session,
      });

      await recordLifecycleEvent({
        user: userId,
        actor: userId,
        eventType: "account.deactivated",
        metadata: { recoveryExpiresAt: expiresAt },
        ...metadata,
        session,
      });
    });

    return {
      message: "Account deactivated. Use the recovery email to restore access.",
      recoveryExpiresAt: expiresAt,
    };
  } finally {
    await session.endSession();
  }
}

export async function requestAccountDeletion({
  userId,
  req,
  reauthentication,
}) {
  await verifyLifecycleReauthentication({ userId, reauthentication });

  const now = new Date();
  const scheduledFor = getRecoveryExpiry();
  const metadata = getRequestMetadata(req);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);

      assertActiveUser(user);
      await ensureNoOwnedOrganizations(userId, session);

      user.status = "disabled";
      user.lifecycle = {
        ...user.lifecycle?.toObject?.(),
        state: "deletion_pending",
        requestedAt: now,
        scheduledFor,
        deactivatedAt: now,
      };

      await user.save({ session });

      await revokeAllUserSessions(userId, session);

      await queueRecoveryEmail({
        user,
        purpose: "account_deletion_cancel",
        eventType: "account.deletion_requested",
        actionLabel: "Account deletion request",
        resourceName: "Account",
        recoveryPath: "/account-recovery",
        expiresAt: scheduledFor,
        session,
      });

      await recordLifecycleEvent({
        user: userId,
        actor: userId,
        eventType: "account.deletion_requested",
        metadata: { scheduledFor },
        ...metadata,
        session,
      });
    });

    return {
      message:
        "Account deletion requested. You can cancel it during the 30-day recovery period.",
      scheduledFor,
    };
  } finally {
    await session.endSession();
  }
}

// --------------------------------------------------
// ORGANIZATION LIFECYCLE
// --------------------------------------------------

async function getOwnedOrganization({ organizationId, userId, session }) {
  const membership = await Membership.findOne({
    organization: organizationId,
    user: userId,
    role: "owner",
    status: "active",
  }).session(session);

  if (!membership) {
    throw createServiceError(
      403,
      "ORGANIZATION_OWNER_REQUIRED",
      "Only an active organization owner can perform this action.",
    );
  }

  const organization =
    await Organization.findById(organizationId).session(session);

  if (!organization) {
    throw createServiceError(
      404,
      "ORGANIZATION_NOT_FOUND",
      "Organization not found.",
    );
  }

  assertActiveOrganization(organization);

  return organization;
}

export async function deactivateOrganization({
  organizationId,
  userId,
  req,
  reauthentication,
}) {
  await verifyLifecycleReauthentication({ userId, reauthentication });

  const now = new Date();
  const expiresAt = getRecoveryExpiry();
  const metadata = getRequestMetadata(req);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const organization = await getOwnedOrganization({
        organizationId,
        userId,
        session,
      });

      const user = await User.findById(userId).session(session);

      if (
        !user ||
        user.status !== "active" ||
        user.lifecycle?.state !== "active"
      ) {
        throw createServiceError(
          403,
          "ACCOUNT_NOT_ACTIVE",
          "An active account is required.",
        );
      }

      organization.status = "disabled";
      organization.lifecycle = {
        ...organization.lifecycle?.toObject?.(),
        state: "deactivated",
        requestedAt: now,
        scheduledFor: null,
        deactivatedAt: now,
      };

      await organization.save({ session });

      await queueRecoveryEmail({
        user,
        organization,
        purpose: "organization_restore",
        eventType: "organization.deactivated",
        actionLabel: "Organization deactivation",
        resourceName: "Organization",
        recoveryPath: "/organization-recovery",
        expiresAt,
        session,
      });

      await recordLifecycleEvent({
        user: userId,
        organization: organizationId,
        actor: userId,
        eventType: "organization.deactivated",
        metadata: { recoveryExpiresAt: expiresAt },
        ...metadata,
        session,
      });
    });

    return {
      message:
        "Organization deactivated. Use the recovery email to restore it.",
      recoveryExpiresAt: expiresAt,
    };
  } finally {
    await session.endSession();
  }
}

export async function requestOrganizationDeletion({
  organizationId,
  userId,
  req,
  reauthentication,
}) {
  await verifyLifecycleReauthentication({ userId, reauthentication });

  const now = new Date();
  const scheduledFor = getRecoveryExpiry();
  const metadata = getRequestMetadata(req);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const organization = await getOwnedOrganization({
        organizationId,
        userId,
        session,
      });

      const user = await User.findById(userId).session(session);

      if (
        !user ||
        user.status !== "active" ||
        user.lifecycle?.state !== "active"
      ) {
        throw createServiceError(
          403,
          "ACCOUNT_NOT_ACTIVE",
          "An active account is required.",
        );
      }

      organization.status = "disabled";
      organization.lifecycle = {
        ...organization.lifecycle?.toObject?.(),
        state: "deletion_pending",
        requestedAt: now,
        scheduledFor,
        deactivatedAt: now,
      };

      await organization.save({ session });

      await queueRecoveryEmail({
        user,
        organization,
        purpose: "organization_deletion_cancel",
        eventType: "organization.deletion_requested",
        actionLabel: "Organization deletion request",
        resourceName: "Organization",
        recoveryPath: "/organization-recovery",
        expiresAt: scheduledFor,
        session,
      });

      await recordLifecycleEvent({
        user: userId,
        organization: organizationId,
        actor: userId,
        eventType: "organization.deletion_requested",
        metadata: { scheduledFor },
        ...metadata,
        session,
      });
    });

    return {
      message:
        "Organization deletion requested. It can be restored during the 30-day recovery period.",
      scheduledFor,
    };
  } finally {
    await session.endSession();
  }
}

// --------------------------------------------------
// RECOVERY
// --------------------------------------------------

export async function recoverLifecycleResource({ token, req }) {
  if (
    !token ||
    typeof token !== "string" ||
    token.length > 200 ||
    !/^[a-f0-9]+$/i.test(token)
  ) {
    throw createServiceError(
      400,
      "INVALID_RECOVERY_TOKEN",
      "A valid recovery token is required.",
    );
  }

  const tokenHash = hashLifecycleToken(token);
  const now = new Date();
  const metadata = getRequestMetadata(req);

  const session = await mongoose.startSession();

  let recoveryResult;

  try {
    await session.withTransaction(async () => {
      const lifecycleToken = await LifecycleToken.findOneAndUpdate(
        {
          tokenHash,
          consumedAt: null,
          expiresAt: { $gt: now },
        },
        {
          $set: {
            consumedAt: now,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      );

      if (!lifecycleToken) {
        throw createServiceError(
          400,
          "RECOVERY_TOKEN_INVALID_OR_EXPIRED",
          "This recovery link is invalid, expired, or has already been used.",
        );
      }

      const purpose = lifecycleToken.purpose;

      if (
        purpose === "account_restore" ||
        purpose === "account_deletion_cancel"
      ) {
        const expectedState =
          purpose === "account_restore" ? "deactivated" : "deletion_pending";

        const user = await User.findById(lifecycleToken.user).session(session);

        if (!user || user.lifecycle?.state !== expectedState) {
          throw createServiceError(
            409,
            "ACCOUNT_NOT_RECOVERABLE",
            "This recovery link does not match the current account state.",
          );
        }

        if (
          expectedState === "deletion_pending" &&
          user.lifecycle?.scheduledFor &&
          user.lifecycle.scheduledFor <= now
        ) {
          throw createServiceError(
            410,
            "RECOVERY_WINDOW_EXPIRED",
            "The account recovery period has expired.",
          );
        }

        user.status = "active";
        user.lifecycle = {
          ...user.lifecycle?.toObject?.(),
          state: "active",
          requestedAt: null,
          scheduledFor: null,
          deactivatedAt: null,
          restoredAt: now,
        };

        await user.save({ session });

        await LifecycleEvent.create(
          [
            {
              user: user._id,
              actor: user._id,
              eventType:
                purpose === "account_deletion_cancel"
                  ? "account.deletion_cancelled"
                  : "account.restored",
              metadata: {},
              ...metadata,
            },
          ],
          { session },
        );
      } else if (
        purpose === "organization_restore" ||
        purpose === "organization_deletion_cancel"
      ) {
        const expectedState =
          purpose === "organization_restore"
            ? "deactivated"
            : "deletion_pending";

        const organization = await Organization.findById(
          lifecycleToken.organization,
        ).session(session);

        if (!organization || organization.lifecycle?.state !== expectedState) {
          throw createServiceError(
            409,
            "ORGANIZATION_NOT_RECOVERABLE",
            "This recovery link does not match the current organization state.",
          );
        }

        if (
          expectedState === "deletion_pending" &&
          organization.lifecycle?.scheduledFor &&
          organization.lifecycle.scheduledFor <= now
        ) {
          throw createServiceError(
            410,
            "RECOVERY_WINDOW_EXPIRED",
            "The organization recovery period has expired.",
          );
        }

        organization.status = "active";
        organization.lifecycle = {
          ...organization.lifecycle?.toObject?.(),
          state: "active",
          requestedAt: null,
          scheduledFor: null,
          deactivatedAt: null,
          restoredAt: now,
        };

        await organization.save({ session });

        await LifecycleEvent.create(
          [
            {
              user: lifecycleToken.user,
              organization: organization._id,
              actor: lifecycleToken.user,
              eventType:
                purpose === "organization_deletion_cancel"
                  ? "organization.deletion_cancelled"
                  : "organization.restored",
              metadata: {},
              ...metadata,
            },
          ],
          { session },
        );
      } else {
        throw createServiceError(
          400,
          "INVALID_RECOVERY_PURPOSE",
          "This recovery link has an unsupported purpose.",
        );
      }

      recoveryResult = {
        message:
          "Recovery completed successfully. You can now access the resource again.",
      };
    });

    return recoveryResult;
  } finally {
    await session.endSession();
  }
}
