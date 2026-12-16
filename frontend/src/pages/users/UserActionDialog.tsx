import { useState } from "react";

import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import {
  changeUserRole,
  createUser,
  deactivateUser,
  reactivateUser,
  resetUserPassword,
  updateUserProfile,
  type ManagedUser,
  type UserRole,
} from "../../api/usersApi";

import {
  USER_ROLE_DESCRIPTIONS,
  USER_ROLE_LABELS,
  USER_STATUS_LABELS,
  validatePassword,
} from "./userPresentation";

export type UserAction =
  | { kind: "create" }
  | {
      kind: "profile" | "role" | "password" | "status";
      user: ManagedUser;
    };

interface Props {
  action: UserAction;
  currentUserId: string;
  onClose: () => void;
  onSaved: (action: UserAction) => void;
}

export default function UserActionDialog({
  action,
  currentUserId,
  onClose,
  onSaved,
}: Props) {
  const target = action.kind === "create" ? null : action.user;

  const [name, setName] = useState(target?.name ?? "");
  const [email, setEmail] = useState(target?.email ?? "");
  const [role, setRole] = useState<UserRole>(target?.role ?? "VIEWER");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasProfile = action.kind === "create" || action.kind === "profile";
  const hasRole = action.kind === "create" || action.kind === "role";
  const hasPassword = action.kind === "create" || action.kind === "password";
  const isOwnAccount = target?.id === currentUserId;
  const isDeactivation = action.kind === "status" && target?.status === "ACTIVE";

  const title =
    action.kind === "create" ? "Nuevo usuario" :
    action.kind === "profile" ? "Editar perfil" :
    action.kind === "role" ? "Cambiar rol" :
    action.kind === "password" ? "Restablecer contraseña" :
    isDeactivation ? "Desactivar usuario" : "Reactivar usuario";

  const submitLabel =
    action.kind === "create" ? "Registrar usuario" :
    action.kind === "profile" ? "Guardar cambios" :
    action.kind === "role" ? "Cambiar rol" :
    action.kind === "password" ? "Restablecer contraseña" :
    isDeactivation ? "Desactivar usuario" : "Reactivar usuario";

  const unchangedProfile =
    action.kind === "profile" &&
    name.trim() === target?.name &&
    email.trim() === target?.email;

  const unchangedRole = action.kind === "role" && role === target?.role;

  async function handleSubmit(): Promise<void> {
    if (saving) return;

    setError(null);

    if (isOwnAccount && (action.kind === "role" || action.kind === "status")) {
      setError("No puedes cambiar tu propio rol ni desactivar tu cuenta.");
      return;
    }

    if (hasProfile && (!name.trim() || !email.trim())) {
      setError("Completa el nombre y correo electrónico.");
      return;
    }

    if (hasPassword) {
      const passwordError = validatePassword(password, confirmation);

      if (passwordError) {
        setError(passwordError);
        return;
      }
    }

    setSaving(true);

    try {
      switch (action.kind) {
        case "create":
          await createUser({
            name: name.trim(),
            email: email.trim(),
            role,
            password,
          });
          break;
        case "profile":
          await updateUserProfile(action.user.id, {
            name: name.trim(),
            email: email.trim(),
          });
          break;
        case "role":
          await changeUserRole(action.user.id, role);
          break;
        case "password":
          await resetUserPassword(action.user.id, password);
          break;
        case "status":
          if (action.user.status === "ACTIVE") {
            await deactivateUser(action.user.id);
          } else {
            await reactivateUser(action.user.id);
          }
          break;
      }

      setPassword("");
      setConfirmation("");
      onSaved(action);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar la operación.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
        open
        fullWidth
        maxWidth="sm"
        onClose={() => {
          if (!saving) onClose();
        }}
      >
      <Box component="form" onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            {target && (
              <Box>
                <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{target.name}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{target.email}</Typography>
              </Box>
            )}

            {error && <Alert severity="error">{error}</Alert>}

            {hasProfile && (
              <>
                <TextField
                  label="Nombre completo"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  fullWidth
                  required
                  disabled={saving}
                  autoComplete="off"
                  slotProps={{ htmlInput: { maxLength: 255 } }}
                />
                <TextField
                  label="Correo electrónico"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  fullWidth
                  required
                  disabled={saving}
                  autoComplete="off"
                  slotProps={{ htmlInput: { maxLength: 255 } }}
                />
                {action.kind === "profile" && (
                  <Typography variant="body2" color="text.secondary">
                    Si modificas el correo, el usuario deberá usarlo en su próximo inicio de sesión.
                  </Typography>
                )}
              </>
            )}

            {hasRole && (
              <>
                <TextField
                  select
                  label="Rol"
                  value={role}
                  onChange={(event) => setRole(event.target.value as UserRole)}
                  fullWidth
                  disabled={saving}
                  helperText={USER_ROLE_DESCRIPTIONS[role]}
                >
                  {Object.entries(USER_ROLE_LABELS).map(([value, label]) => (
                    <MenuItem key={value} value={value}>{label}</MenuItem>
                  ))}
                </TextField>
                {action.kind === "role" && target?.role === "ADMIN" && role !== "ADMIN" && (
                  <Alert severity="warning">El usuario perderá los permisos de administrador.</Alert>
                )}
              </>
            )}

            {hasPassword && (
              <>
                <TextField
                  label={action.kind === "create" ? "Contraseña" : "Nueva contraseña"}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  fullWidth
                  required
                  disabled={saving}
                  autoComplete="new-password"
                  helperText="Entre 15 y 128 caracteres."
                />
                <TextField
                  label="Confirmar contraseña"
                  type={showPassword ? "text" : "password"}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  fullWidth
                  required
                  disabled={saving}
                  autoComplete="new-password"
                />
                <FormControlLabel
                  control={<Checkbox checked={showPassword} disabled={saving} onChange={(event) => setShowPassword(event.target.checked)} />}
                  label="Mostrar contraseñas"
                  sx={{ alignSelf: "flex-start" }}
                />
                {action.kind === "password" && isOwnAccount && (
                  <Alert severity="info">Se cerrará tu sesión al guardar. Ingresa nuevamente con tu nueva contraseña.</Alert>
                )}
              </>
            )}

            {action.kind === "status" && (
              <Alert severity={isDeactivation ? "warning" : "info"}>
                {isDeactivation
                  ? "El usuario perderá el acceso al ERP mientras esté inactivo. Sus registros se conservarán."
                  : "El usuario recuperará el acceso al ERP con su rol y credenciales actuales."}
                {target && (
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    Estado actual: {USER_STATUS_LABELS[target.status]}
                  </Typography>
                )}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="inherit" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button
            type="submit"
            variant="contained"
            color={isDeactivation ? "error" : "primary"}
            disabled={saving || unchangedProfile || unchangedRole}
          >
            {saving ? "Guardando..." : submitLabel}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
