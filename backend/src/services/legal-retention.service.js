import RetentionPolicy from "../models/retention-policy.model.js";
import LegalHold from "../models/legal-hold.model.js";

function applySession(query, session) {
  return session ? query.session(session) : query;
}

/**
 * Account-level legal hold.
 * Prevents account PII anonymization while the hold is active.
 */
export async function hasUserLegalHold({ userId, session }) {
  if (!userId) {
    throw new Error("User ID is required.");
  }

  const query = LegalHold.exists({
    user: userId,
    scope: "user",
    status: "active",
  });

  return Boolean(await applySession(query, session));
}

/**
 * Organization-level legal hold.
 * Prevents organization deletion/anonymization.
 */

export async function hasOrganizationLegalHold({ organizationId, session }) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  const query = LegalHold.exists({
    organization: organizationId,
    status: "active",
  });

  return Boolean(await applySession(query, session));
}

/**
 * Checks organization-wide, record-type and record-specific holds.
 */
export async function hasActiveLegalHold({
  organizationId,
  recordType,
  recordId = null,
  session,
}) {
  if (!organizationId || !recordType) {
    throw new Error("Organization ID and record type are required.");
  }

  const conditions = [
    { scope: "organization" },
    {
      scope: "record_type",
      recordType,
    },
  ];

  if (recordId) {
    conditions.push({
      scope: "record",
      recordType,
      recordId,
    });
  }

  const query = LegalHold.exists({
    organization: organizationId,
    status: "active",
    $or: conditions,
  });

  return Boolean(await applySession(query, session));
}

/**
 * Returns the applicable active retention policy.
 *
 * No matching policy means no automatic deletion permission.
 */
export async function getActiveRetentionPolicy({
  organizationId,
  recordType,
  jurisdiction,
  referenceDate = new Date(),
  session,
}) {
  if (!organizationId || !recordType || !jurisdiction) {
    throw new Error(
      "Organization ID, record type and jurisdiction are required.",
    );
  }

  const query = RetentionPolicy.findOne({
    organization: organizationId,
    recordType,
    jurisdiction: jurisdiction.toUpperCase(),
    active: true,
    effectiveFrom: { $lte: referenceDate },
    $or: [{ effectiveUntil: null }, { effectiveUntil: { $gt: referenceDate } }],
  }).sort({ effectiveFrom: -1 });

  return applySession(query, session);
}

/**
 * Checks whether a record's legally configured retention period
 * has ended.
 *
 * Returns a consistent result object.
 * Missing policy or invalid basis date fails closed.
 */
export async function isRetentionPeriodComplete({
  organizationId,
  recordType,
  jurisdiction,
  basisDate,
  session,
}) {
  if (!(basisDate instanceof Date) || Number.isNaN(basisDate.getTime())) {
    return {
      eligible: false,
      reason: "INVALID_RETENTION_BASIS_DATE",
      retentionEnd: null,
      policyId: null,
    };
  }

  const policy = await getActiveRetentionPolicy({
    organizationId,
    recordType,
    jurisdiction,
    referenceDate: basisDate,
    session,
  });

  if (!policy) {
    return {
      eligible: false,
      reason: "RETENTION_POLICY_NOT_CONFIGURED",
      retentionEnd: null,
      policyId: null,
    };
  }

  const retentionEnd = new Date(
    basisDate.getTime() + policy.retentionPeriodDays * 24 * 60 * 60 * 1000,
  );

  return {
    eligible: retentionEnd <= new Date(),
    reason:
      retentionEnd <= new Date()
        ? "RETENTION_PERIOD_COMPLETED"
        : "RETENTION_PERIOD_ACTIVE",
    retentionEnd,
    policyId: policy._id,
  };
}
