import apiClient from "../../services/api/apiClient";

export async function acceptOrganizationInvitation(token) {
  if (!token) {
    throw new Error("Invitation token is missing.");
  }

  const response = await apiClient.post(
    "/api/organizations/invitations/accept",
    { token },
  );

  return response.data;
}
