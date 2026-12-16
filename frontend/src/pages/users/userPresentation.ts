import type {
  UserRole,
  UserStatus,
} from "../../api/usersApi";

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Administrador",
  OPERATOR: "Operador",
  VIEWER: "Consulta",
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  ACTIVE: "Activo",
  INACTIVE: "Inactivo",
};

export const USER_ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  ADMIN: "Administra la operación y las cuentas de usuarios.",
  OPERATOR: "Registra y modifica la información operativa.",
  VIEWER: "Consulta la información del sistema sin modificarla.",
};

export const MIN_PASSWORD_LENGTH = 15;
export const MAX_PASSWORD_LENGTH = 128;

export function validatePassword(
  password: string,
  confirmation: string,
): string | null {
  const length = Array.from(password).length;

  if (
    length < MIN_PASSWORD_LENGTH ||
    length > MAX_PASSWORD_LENGTH
  ) {
    return `La contraseña debe tener entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`;
  }

  if (!password.trim()) {
    return "La contraseña no puede contener solamente espacios.";
  }

  if (password !== confirmation) {
    return "Las contraseñas no coinciden.";
  }

  return null;
}
