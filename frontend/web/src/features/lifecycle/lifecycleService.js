import axios from "axios";
import apiClient from "../../services/api/apiClient";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "")
  .trim()
  .replace(/\/+$/, "");

function getErrorMessage(error, fallback) {
  return (
    error.response?.data?.error?.message ||
    error.response?.data?.message ||
    error.message ||
    fallback
  );
}

export async function recoverLifecycleResource(token) {
  if (!API_BASE_URL) {
    throw new Error("API server configuration is missing.");
  }

  try {
    const response = await axios.post(
      `${API_BASE_URL}/api/lifecycle/recover`,
      { token },
      {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-Client-Type": "web",
        },
        timeout: 15000,
      },
    );

    return response.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(error, "Unable to recover your account or organization."),
      { cause: error },
    );
  }
}

export async function submitLifecycleAction({
  resourceType,
  action,
  organizationId,
  reauthentication,
}) {
  if (!["account", "organization"].includes(resourceType)) {
    throw new Error("Invalid lifecycle resource type.");
  }

  if (!["deactivate", "deletion"].includes(action)) {
    throw new Error("Invalid lifecycle action.");
  }

  if (
    resourceType === "organization" &&
    !/^[a-f\d]{24}$/i.test(organizationId || "")
  ) {
    throw new Error("A valid organization must be selected.");
  }

  if (
    !reauthentication ||
    !["password", "google"].includes(reauthentication.method)
  ) {
    throw new Error("Re-authentication is required.");
  }

  const endpoint =
    resourceType === "account"
      ? `/api/lifecycle/account/${action}`
      : `/api/lifecycle/organizations/${organizationId}/${action}`;

  try {
    const response = await apiClient.post(endpoint, reauthentication);
    return response.data;
  } catch (error) {
    throw new Error(
      getErrorMessage(error, "Unable to complete the lifecycle action."),
      { cause: error },
    );
  }
}
