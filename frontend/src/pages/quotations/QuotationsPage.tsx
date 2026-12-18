import { useState } from "react";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import AddOutlined from "@mui/icons-material/AddOutlined";
import { useNavigate } from "react-router";

import { useAuth } from "../../auth/AuthContext";
import { formatDateTime } from "../../utils/formatDateTime";
import CreateQuotationDialog from "./CreateQuotationDialog";
import type { QuotationListItem } from "../../api/paginatedListsApi";
import { usePaginatedList, validateFinancialFilters } from "../../hooks/usePaginatedList";
import ListPagination from "../../components/ListPagination";
import CustomerPageFilter from "../../components/CustomerPageFilter";

const EMPTY_FILTERS = {
  search: "",
  customer_id: "",
  status: "ALL",
  date_from: "",
  date_to: "",
  min_total: "",
  max_total: "",
};

export default function QuotationsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const canEdit =
    user?.role === "ADMIN" || user?.role === "OPERATOR";

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const {
    filters, setFilter, clearFilters, page, setPage, pageSize, changePageSize,
    data, loading, error, refresh,
  } = usePaginatedList<QuotationListItem, typeof EMPTY_FILTERS>(
    "/quotations/page", EMPTY_FILTERS, validateFinancialFilters,
  );

  const quotations = data?.items ?? [];
  const total = data?.total ?? 0;
  const hasActiveFilters = Object.entries(filters).some(([key, value]) => value.trim() !== "" && (key === "search" || value !== "ALL"));

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          mb: 3,
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h1">Cotizaciones</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Consulta y administra las cotizaciones.
          </Typography>
        </Box>

        {canEdit && (
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() => setCreateDialogOpen(true)}
          >
            Nueva cotización
          </Button>
        )}
      </Box>

      <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(3, minmax(0, 1fr))",
            },
            gap: 2,
          }}
        >
          <TextField
            label="Buscar cotización o cliente"
            size="small"
            value={filters.search}
            onChange={(event) => setFilter("search", event.target.value)}
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />

          <CustomerPageFilter
            customerId={filters.customer_id}
            onChange={(value) => setFilter("customer_id", value)}
          />

          <TextField
            select
            label="Estado"
            size="small"
            value={filters.status}
            onChange={(event) => setFilter("status", event.target.value)}
          >
            <MenuItem value="ALL">Todos los estados</MenuItem>
            <MenuItem value="DRAFT">Borrador</MenuItem>
            <MenuItem value="SENT">Enviada</MenuItem>
            <MenuItem value="ACCEPTED">Aceptada</MenuItem>
            <MenuItem value="REJECTED">Rechazada</MenuItem>
            <MenuItem value="CANCELLED">Cancelada</MenuItem>
          </TextField>

          <TextField
            label="Creada desde"
            type="date"
            size="small"
            value={filters.date_from}
            onChange={(event) => setFilter("date_from", event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />

          <TextField
            label="Creada hasta"
            type="date"
            size="small"
            value={filters.date_to}
            onChange={(event) => setFilter("date_to", event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 1.5,
            }}
          >
            <TextField
              label="Total mínimo"
              type="number"
              size="small"
              value={filters.min_total}
              onChange={(event) => setFilter("min_total", event.target.value)}
              slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
            />

            <TextField
              label="Total máximo"
              type="number"
              size="small"
              value={filters.max_total}
              onChange={(event) => setFilter("max_total", event.target.value)}
              slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
            />
          </Box>
        </Box>

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 2,
            mt: 2,
          }}
        >
          <Typography color="text.secondary" variant="body2">
            {loading ? "Consultando..." : `${total} ${total === 1 ? "cotización" : "cotizaciones"}`}
          </Typography>

          <Button size="small" onClick={clearFilters} disabled={!hasActiveFilters}>
            Limpiar filtros
          </Button>
        </Box>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => refresh()}>Reintentar</Button>}>
          {error}
        </Alert>
      )}

      <TableContainer component={Paper} variant="outlined">
        <Table sx={{ minWidth: 1050 }}>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Cliente</TableCell>
              <TableCell>Creada el</TableCell>
              <TableCell>Estado</TableCell>
              <TableCell align="right">Subtotal</TableCell>
              <TableCell align="right">Impuesto</TableCell>
              <TableCell align="right">Total</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell>
              </TableRow>
            ) : quotations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 6, color: "text.secondary" }}>
                  {error ? "No se pudo consultar el listado."
                    : hasActiveFilters ? "No se encontraron cotizaciones con esos filtros."
                    : "No hay cotizaciones registradas."}
                </TableCell>
              </TableRow>
            ) : (
              quotations.map((quotation) => (
                <TableRow
                  key={quotation.id}
                  hover
                  role="link"
                  tabIndex={0}
                  onClick={() => navigate(`/quotations/${quotation.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      navigate(`/quotations/${quotation.id}`);
                    }
                  }}
                  sx={{ cursor: "pointer" }}
                >
                  <TableCell>{quotation.id.slice(0, 8)}</TableCell>
                  <TableCell>
                    {quotation.customer_name ?? `Cliente ${quotation.customer_id.slice(0, 8)}`}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {formatDateTime(quotation.created_at)}
                  </TableCell>
                  <TableCell>
                    <QuotationStatusChip status={quotation.status} />
                  </TableCell>
                  <TableCell align="right">
                    {formatMoney(quotation.subtotal, quotation.currency)}
                  </TableCell>
                  <TableCell align="right">
                    {formatMoney(quotation.tax, quotation.currency)}
                  </TableCell>
                  <TableCell align="right">
                    <Typography sx={{ fontWeight: 600 }}>
                      {formatMoney(quotation.total, quotation.currency)}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {!loading && !error && data && (
          <ListPagination total={total} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={changePageSize} />
        )}
      </TableContainer>

      <CreateQuotationDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onCreated={(quotationId) => {
          setCreateDialogOpen(false);
          navigate(`/quotations/${quotationId}`);
        }}
      />
    </Box>
  );
}

function formatMoney(value: string | number, currency: string): string {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return "—";

  return `${currency} ${amount.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function QuotationStatusChip({ status }: { status: string }) {
  const labels: Record<string, string> = {
    DRAFT: "Borrador",
    SENT: "Enviada",
    ACCEPTED: "Aceptada",
    REJECTED: "Rechazada",
    CANCELLED: "Cancelada",
  };

  return (
    <Chip
      size="small"
      label={labels[status] ?? status}
      color={
        status === "ACCEPTED"
          ? "success"
          : status === "REJECTED" || status === "CANCELLED"
            ? "error"
            : "default"
      }
      variant="outlined"
    />
  );
}
