import { apiRequest } from "./apiClient";

export interface UserDisplay {
  id: string;
  name: string;
}

export async function getUserDisplay(
  userId: string,
): Promise<UserDisplay> {
  const response = await apiRequest(
    `/users/${userId}/display`,
    {
      method: "GET",
    },
  );

  if (!response.ok) {
    throw new Error(
      "No se pudo consultar el usuario.",
    );
  }

  return response.json();
}