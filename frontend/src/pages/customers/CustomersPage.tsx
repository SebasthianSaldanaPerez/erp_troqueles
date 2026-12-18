import { useState } from "react";

import {
  Alert, Box, Button, Chip, CircularProgress, MenuItem, Paper, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";

import AddOutlined from "@mui/icons-material/AddOutlined";
import { useNavigate } from "react-router";

import { useAuth } from "../../auth/AuthContext";
import { type CustomerListItem } from "../../api/paginatedListsApi";
import { usePaginatedList } from "../../hooks/usePaginatedList";
import ListPagination from "../../components/ListPagination";
import CreateCustomerDialog from "./CreateCustomerDialog";

const EMPTY_FILTERS = { search: "", status: "ALL" };

export default function CustomersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canEdit = user?.role === "ADMIN" || user?.role === "OPERATOR";
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const {
    filters, setFilter, clearFilters, page, setPage, pageSize, changePageSize,
    data, loading, error, refresh,
  } = usePaginatedList<CustomerListItem, typeof EMPTY_FILTERS>("/customers/page", EMPTY_FILTERS);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const hasFilters = Boolean(filters.search || filters.status !== "ALL");

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 3, gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h1">Clientes</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Consulta y administra los clientes registrados.
          </Typography>
        </Box>
        {canEdit && (
          <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setCreateDialogOpen(true)}>
            Nuevo cliente
          </Button>
        )}
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2, flexWrap: "wrap" }}>
        <TextField
          placeholder="Buscar cliente..."
          size="small"
          value={filters.search}
          onChange={(event) => setFilter("search", event.target.value)}
          slotProps={{ htmlInput: { maxLength: 255 } }}
          sx={{ width: 320 }}
        />
        <TextField
          select
          label="Estado"
          size="small"
          value={filters.status}
          onChange={(event) => setFilter("status", event.target.value)}
          sx={{ width: 180 }}
        >
          <MenuItem value="ALL">Todos</MenuItem>
          <MenuItem value="ACTIVE">Activos</MenuItem>
          <MenuItem value="INACTIVE">Inactivos</MenuItem>
        </TextField>
        {hasFilters && <Button size="small" onClick={clearFilters}>Limpiar filtros</Button>}
        <Typography color="text.secondary" sx={{ ml: "auto", fontSize: 14 }}>
          {loading ? "Consultando..." : `${total} ${total === 1 ? "cliente" : "clientes"}`}
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => refresh()}>Reintentar</Button>}>
          {error}
        </Alert>
      )}

      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Cliente</TableCell>
              <TableCell>RFC</TableCell>
              <TableCell>Contacto</TableCell>
              <TableCell>Teléfono</TableCell>
              <TableCell>Correo</TableCell>
              <TableCell>Estado</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell>
              </TableRow>
            ) : error ? (
              <TableRow><TableCell colSpan={6} align="center" sx={{ py: 6 }}>No se pudo consultar el listado.</TableCell></TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 6, color: "text.secondary" }}>
                  {hasFilters ? "No se encontraron clientes con esos filtros." : "No hay clientes registrados."}
                </TableCell>
              </TableRow>
            ) : items.map((item) => (
              <TableRow
                key={item.id}
                hover
                role="link"
                tabIndex={0}
                onClick={() => navigate(`/customers/${item.id}`)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    navigate(`/customers/${item.id}`);
                  }
                }}
                sx={{ cursor: "pointer" }}
              >
                <TableCell><Typography sx={{ fontWeight: 600 }}>{item.business_name}</Typography></TableCell>
                <TableCell>{item.rfc ?? "—"}</TableCell>
                <TableCell>{item.contact_name ?? "—"}</TableCell>
                <TableCell>{item.phone ?? "—"}</TableCell>
                <TableCell>{item.email ?? "—"}</TableCell>
                <TableCell>
                  <Chip size="small" label={item.status === "ACTIVE" ? "Activo" : "Inactivo"} color={item.status === "ACTIVE" ? "success" : "default"} variant="outlined" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!loading && !error && data && (
          <ListPagination
            total={total}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={changePageSize}
          />
        )}
      </TableContainer>

      <CreateCustomerDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onCreated={async () => { refresh(true); }}
      />
    </Box>
  );
}
