import { useEffect, useState } from "react";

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
import { getCustomer } from "../customers/customersApi";
import { formatDateTime } from "../../utils/formatDateTime";
import CreateQuotationDialog from "./CreateQuotationDialog";
import { getQuotations } from "./quotationsApi";
import type { Quotation } from "./types";

export default function QuotationsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const canEdit =
    user?.role === "ADMIN" || user?.role === "OPERATOR";

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [customerNames, setCustomerNames] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [customerFilter, setCustomerFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [minTotal, setMinTotal] = useState("");
  const [maxTotal, setMaxTotal] = useState("");

  useEffect(() => {
    let active = true;

    async function loadQuotations() {
      setLoading(true);
      setError(null);

      try {
        const data = await getQuotations();

        if (!active) {
          return;
        }

        setQuotations(data);
        setLoading(false);

        const customerIds = [...new Set(data.map((quotation) => quotation.customer_id))];

        const customers = await Promise.all(
          customerIds.map(async (customerId) => {
            try {
              const customer = await getCustomer(customerId);
              return { id: customerId, name: customer.business_name };
            } catch {
              return { id: customerId, name: null };
            }
          }),
        );

        if (!active) {
          return;
        }

        const names: Record<string, string | null> = {};

        for (const customer of customers) {
          names[customer.id] = customer.name;
        }

        setCustomerNames(names);
      } catch {
        if (active) {
          setError("No se pudieron cargar las cotizaciones.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadQuotations();

    return () => {
      active = false;
    };
  }, []);

  const customerIds = [...new Set(quotations.map((quotation) => quotation.customer_id))]
    .sort((a, b) =>
      (customerNames[a] ?? a).localeCompare(customerNames[b] ?? b, "es"),
    );

  const filteredQuotations = quotations
    .filter((quotation) => {
      const searchText = search.trim().toLowerCase();
      const customerName = customerNames[quotation.customer_id] ?? "";
      const localDate = getLocalDate(quotation.created_at);
      const total = Number(quotation.total);

      const matchesSearch =
        !searchText ||
        quotation.id.toLowerCase().includes(searchText) ||
        quotation.customer_id.toLowerCase().includes(searchText) ||
        customerName.toLowerCase().includes(searchText);

      const matchesCustomer =
        customerFilter === "ALL" || quotation.customer_id === customerFilter;

      const matchesStatus =
        statusFilter === "ALL" || quotation.status === statusFilter;

      const matchesDateFrom =
        !dateFrom || (localDate !== null && localDate >= dateFrom);

      const matchesDateTo =
        !dateTo || (localDate !== null && localDate <= dateTo);

      const matchesMinTotal =
        minTotal.trim() === "" ||
        (Number.isFinite(total) && total >= Number(minTotal));

      const matchesMaxTotal =
        maxTotal.trim() === "" ||
        (Number.isFinite(total) && total <= Number(maxTotal));

      return (
        matchesSearch &&
        matchesCustomer &&
        matchesStatus &&
        matchesDateFrom &&
        matchesDateTo &&
        matchesMinTotal &&
        matchesMaxTotal
      );
    })
    .sort((a, b) => {
      if (!a.created_at) return b.created_at ? 1 : 0;
      if (!b.created_at) return -1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const hasActiveFilters =
    Boolean(search || dateFrom || dateTo || minTotal || maxTotal) ||
    customerFilter !== "ALL" ||
    statusFilter !== "ALL";

  function clearFilters() {
    setSearch("");
    setCustomerFilter("ALL");
    setStatusFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setMinTotal("");
    setMaxTotal("");
  }

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: 300 }}>
        <CircularProgress />
      </Box>
    );
  }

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
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <TextField
            select
            label="Cliente"
            size="small"
            value={customerFilter}
            onChange={(event) => setCustomerFilter(event.target.value)}
          >
            <MenuItem value="ALL">Todos los clientes</MenuItem>
            {customerIds.map((customerId) => (
              <MenuItem key={customerId} value={customerId}>
                {customerNames[customerId] ?? customerId.slice(0, 8)}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label="Estado"
            size="small"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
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
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />

          <TextField
            label="Creada hasta"
            type="date"
            size="small"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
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
              value={minTotal}
              onChange={(event) => setMinTotal(event.target.value)}
              slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
            />

            <TextField
              label="Total máximo"
              type="number"
              size="small"
              value={maxTotal}
              onChange={(event) => setMaxTotal(event.target.value)}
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
            {filteredQuotations.length} cotización
            {filteredQuotations.length === 1 ? "" : "es"}
          </Typography>

          <Button size="small" onClick={clearFilters} disabled={!hasActiveFilters}>
            Limpiar filtros
          </Button>
        </Box>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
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
            {filteredQuotations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 6, color: "text.secondary" }}>
                  {quotations.length === 0
                    ? "No hay cotizaciones registradas."
                    : "No se encontraron cotizaciones con esos filtros."}
                </TableCell>
              </TableRow>
            ) : (
              filteredQuotations.map((quotation) => (
                <TableRow
                  key={quotation.id}
                  hover
                  onClick={() => navigate(`/quotations/${quotation.id}`)}
                  sx={{ cursor: "pointer" }}
                >
                  <TableCell>{quotation.id.slice(0, 8)}</TableCell>
                  <TableCell>
                    {customerNames[quotation.customer_id] === undefined
                      ? "Consultando..."
                      : customerNames[quotation.customer_id] ?? quotation.customer_id.slice(0, 8)}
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

function getLocalDate(value: string | null): string | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return year && month && day ? `${year}-${month}-${day}` : null;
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
