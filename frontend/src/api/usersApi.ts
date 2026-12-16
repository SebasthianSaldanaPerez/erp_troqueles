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

export type UserRole = "ADMIN" | "OPERATOR" | "VIEWER";

export type UserStatus = "ACTIVE" | "INACTIVE";

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

export interface UserFilters {
  search: string;
  role: UserRole | "ALL";
  status: UserStatus | "ALL";
}

export interface UsersPageResponse {
  items: ManagedUser[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserProfileRequest {
  name: string;
  email: string;
}

function checkResponse(
  response: Response,
  fallback: string,
): void {
  if (response.ok) return;

  switch (response.status) {
    case 401:
      throw new Error("Tu sesión ha expirado. Inicia sesión nuevamente.");
    case 403:
      throw new Error("No tienes permiso para realizar esta acción.");
    case 404:
      throw new Error("El usuario ya no está disponible.");
    case 409:
      throw new Error("Ese correo electrónico ya pertenece a otro usuario.");
    case 422:
      throw new Error("Revisa que los datos ingresados sean válidos.");
    default:
      throw new Error(fallback);
  }
}

export async function getUsersPage(
  filters: UserFilters,
  page: number,
  pageSize: number,
): Promise<UsersPageResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });

  const search = filters.search.trim();

  if (search) params.set("search", search);
  if (filters.role !== "ALL") params.set("role", filters.role);
  if (filters.status !== "ALL") params.set("status", filters.status);

  const response = await apiRequest(
    `/users/page?${params.toString()}`,
    { method: "GET" },
  );

  checkResponse(response, "No se pudieron cargar los usuarios.");

  return response.json();
}

export async function createUser(
  data: CreateUserRequest,
): Promise<string> {
  const response = await apiRequest("/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  checkResponse(response, "No se pudo registrar el usuario.");

  const result: { id: string } = await response.json();

  return result.id;
}

export async function updateUserProfile(
  userId: string,
  data: UpdateUserProfileRequest,
): Promise<void> {
  const response = await apiRequest(
    `/users/${userId}/profile`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );

  checkResponse(response, "No se pudo actualizar el perfil.");
}

export async function changeUserRole(
  userId: string,
  role: UserRole,
): Promise<void> {
  const response = await apiRequest(
    `/users/${userId}/role`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    },
  );

  checkResponse(response, "No se pudo cambiar el rol.");
}

export async function resetUserPassword(
  userId: string,
  newPassword: string,
): Promise<void> {
  const response = await apiRequest(
    `/users/${userId}/password`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ new_password: newPassword }),
    },
  );

  checkResponse(response, "No se pudo restablecer la contraseña.");
}

export async function deactivateUser(
  userId: string,
): Promise<void> {
  const response = await apiRequest(
    `/users/${userId}/deactivate`,
    { method: "PATCH" },
  );

  checkResponse(response, "No se pudo desactivar el usuario.");
}

export async function reactivateUser(
  userId: string,
): Promise<void> {
  const response = await apiRequest(
    `/users/${userId}/reactivate`,
    { method: "PATCH" },
  );

  checkResponse(response, "No se pudo reactivar el usuario.");
}
