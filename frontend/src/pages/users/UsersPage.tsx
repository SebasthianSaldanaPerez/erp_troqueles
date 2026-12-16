import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import AddOutlined from "@mui/icons-material/AddOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";

import { useAuth } from "../../auth/AuthContext";

import {
  getUsersPage,
  type ManagedUser,
  type UserFilters,
  type UsersPageResponse,
} from "../../api/usersApi";

import UserActionDialog, { type UserAction } from "./UserActionDialog";

import {
  USER_ROLE_LABELS,
  USER_STATUS_LABELS,
} from "./userPresentation";

const EMPTY_FILTERS: UserFilters = {
  search: "",
  role: "ALL",
  status: "ALL",
};

interface RowMenu {
  anchor: HTMLElement;
  user: ManagedUser;
}

function successMessage(action: UserAction): string {
  if (action.kind === "create") return "Usuario registrado correctamente.";
  if (action.kind === "profile") return "Perfil actualizado correctamente.";
  if (action.kind === "role") return "Rol actualizado correctamente.";
  if (action.kind === "password") return "Contraseña restablecida correctamente.";

  return action.user.status === "ACTIVE"
    ? "Usuario desactivado correctamente."
    : "Usuario reactivado correctamente.";
}

export default function UsersPage() {
  const { user, loading: authLoading, refreshUser, logout } = useAuth();

  const isAdmin = user?.role === "ADMIN";

  const [draft, setDraft] = useState<UserFilters>({ ...EMPTY_FILTERS });
  const [filters, setFilters] = useState<UserFilters>({ ...EMPTY_FILTERS });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [data, setData] = useState<UsersPageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [menu, setMenu] = useState<RowMenu | null>(null);
  const [action, setAction] = useState<UserAction | null>(null);

  useEffect(() => {
    if (!isAdmin || authLoading) return;

    let active = true;

    setLoading(true);
    setError(null);
    setData(null);
    setMenu(null);

    async function load(): Promise<void> {
      try {
        const result = await getUsersPage(filters, page + 1, pageSize);

        if (!active) return;

        const lastPage = Math.max(0, result.total_pages - 1);

        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setData(result);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudieron cargar los usuarios.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => { active = false; };
  }, [isAdmin, authLoading, user?.id, filters, page, pageSize, reloadKey]);

  function applyFilters(next: UserFilters): void {
    setSuccess(null);
    setDraft({ ...next });
    setFilters({ ...next });
    setPage(0);
  }

  function openAction(kind: "profile" | "role" | "password" | "status"): void {
    if (!menu) return;

    const selectedUser = menu.user;

    setMenu(null);
    setSuccess(null);

    if (
      selectedUser.id === user?.id &&
      (kind === "role" || kind === "status")
    ) return;

    setAction({ kind, user: selectedUser });
  }

  function handleSaved(saved: UserAction): void {
    setAction(null);

    if (
      saved.kind === "password" &&
      saved.user.id === user?.id
    ) {
      setData(null);
      logout();
      return;
    }

    setSuccess(successMessage(saved));
    setReloadKey((value) => value + 1);

    if (saved.kind === "profile" && saved.user.id === user?.id) {
      void refreshUser();
    }
  }

  if (authLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 5 }}>
        <CircularProgress size={30} />
      </Box>
    );
  }

  if (!isAdmin || !user) {
    return <Alert severity="error">No tienes permiso para consultar usuarios.</Alert>;
  }

  const isMenuOwnAccount = menu?.user.id === user.id;

  return (
    <Stack spacing={3}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h1">Usuarios</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Administra las cuentas y los permisos de acceso al ERP.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
          <Button variant="outlined" disabled={loading} onClick={() => setReloadKey((value) => value + 1)}>
            Actualizar
          </Button>
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() => { setSuccess(null); setAction({ kind: "create" }); }}
          >
            Nuevo usuario
          </Button>
        </Stack>
      </Box>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Box component="form" onSubmit={(event) => { event.preventDefault(); applyFilters(draft); }}>
          <Stack spacing={2}>
            <Typography variant="h2">Filtros</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr" }, gap: 2 }}>
              <TextField
                size="small"
                label="Nombre o correo electrónico"
                value={draft.search}
                onChange={(event) => setDraft((value) => ({ ...value, search: event.target.value }))}
                slotProps={{ htmlInput: { maxLength: 255 } }}
              />
              <TextField
                size="small"
                select
                label="Rol"
                value={draft.role}
                onChange={(event) => setDraft((value) => ({ ...value, role: event.target.value as UserFilters["role"] }))}
              >
                <MenuItem value="ALL">Todos los roles</MenuItem>
                {Object.entries(USER_ROLE_LABELS).map(([value, label]) => (
                  <MenuItem key={value} value={value}>{label}</MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                select
                label="Estado"
                value={draft.status}
                onChange={(event) => setDraft((value) => ({ ...value, status: event.target.value as UserFilters["status"] }))}
              >
                <MenuItem value="ALL">Todos</MenuItem>
                {Object.entries(USER_STATUS_LABELS).map(([value, label]) => (
                  <MenuItem key={value} value={value}>{label}</MenuItem>
                ))}
              </TextField>
            </Box>
            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
              <Button color="inherit" onClick={() => applyFilters({ ...EMPTY_FILTERS })}>Limpiar filtros</Button>
              <Button type="submit" variant="contained" startIcon={<SearchOutlined />}>Buscar</Button>
            </Stack>
          </Stack>
        </Box>
      </Paper>

      {success && <Alert severity="success" onClose={() => setSuccess(null)}>{success}</Alert>}

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h2">Usuarios registrados</Typography>
        {!loading && data && (
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5, mb: 2 }}>
            {data.total.toLocaleString("es-MX")} {data.total === 1 ? "usuario encontrado" : "usuarios encontrados"}
          </Typography>
        )}

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 5 }}>
            <CircularProgress size={30} />
          </Box>
        ) : error ? (
          <Alert
            severity="error"
            sx={{ mt: 2 }}
            action={<Button color="inherit" size="small" onClick={() => setReloadKey((value) => value + 1)}>Reintentar</Button>}
          >
            {error}
          </Alert>
        ) : data && data.items.length > 0 ? (
          <TableContainer>
            <Table size="small" sx={{ minWidth: 660 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Usuario</TableCell>
                  <TableCell>Rol</TableCell>
                  <TableCell>Estado</TableCell>
                  <TableCell align="right">Acciones</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell sx={{ py: 1.5, minWidth: 240, maxWidth: 380 }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{item.name}</Typography>
                        {item.id === user.id && <Chip size="small" variant="outlined" label="Tu cuenta" />}
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{item.email}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip size="small" variant="outlined" label={USER_ROLE_LABELS[item.role] ?? item.role} />
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        variant="outlined"
                        color={item.status === "ACTIVE" ? "success" : "default"}
                        label={USER_STATUS_LABELS[item.status] ?? item.status}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        color="inherit"
                        endIcon={<MoreVertOutlined />}
                        onClick={(event) => setMenu({ anchor: event.currentTarget, user: item })}
                        aria-label={`Acciones de ${item.name}`}
                        aria-haspopup="menu"
                        aria-expanded={menu?.user.id === item.id}
                      >
                        Acciones
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Typography color="text.secondary" sx={{ py: 3 }}>No hay usuarios que coincidan con los filtros.</Typography>
        )}

        {!loading && !error && data && (
          <TablePagination
            component="div"
            count={data.total}
            page={Math.min(page, Math.max(0, data.total_pages - 1))}
            rowsPerPage={pageSize}
            rowsPerPageOptions={[10, 25, 50]}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => { setPageSize(Number(event.target.value)); setPage(0); }}
            labelRowsPerPage="Registros por página"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            getItemAriaLabel={(type) => ({ first: "Primera página", last: "Última página", next: "Página siguiente", previous: "Página anterior" })[type]}
          />
        )}
      </Paper>

      <Menu
        anchorEl={menu?.anchor ?? null}
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem onClick={() => openAction("profile")}>Editar perfil</MenuItem>
        <MenuItem disabled={isMenuOwnAccount} onClick={() => openAction("role")}>Cambiar rol</MenuItem>
        <MenuItem onClick={() => openAction("password")}>Restablecer contraseña</MenuItem>
        <MenuItem
          disabled={isMenuOwnAccount}
          sx={{ color: menu?.user.status === "ACTIVE" ? "error.main" : "text.primary" }}
          onClick={() => openAction("status")}
        >
          {menu?.user.status === "ACTIVE" ? "Desactivar usuario" : "Reactivar usuario"}
        </MenuItem>
      </Menu>

      {action && (
        <UserActionDialog
          key={action.kind === "create" ? "create" : `${action.kind}-${action.user.id}`}
          action={action}
          currentUserId={user.id}
          onClose={() => setAction(null)}
          onSaved={handleSaved}
        />
      )}
    </Stack>
  );
}
