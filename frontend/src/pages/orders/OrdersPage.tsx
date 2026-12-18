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

import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";

import { useNavigate } from "react-router";

import { formatDateTime } from "../../utils/formatDateTime";
import type { OrderListItem } from "../../api/paginatedListsApi";
import { usePaginatedList, validateFinancialFilters } from "../../hooks/usePaginatedList";
import ListPagination from "../../components/ListPagination";
import CustomerPageFilter from "../../components/CustomerPageFilter";

const ORDER_STATUSES = [
  { value: "CREATED", label: "Creada" },
  { value: "IN_PROGRESS", label: "En proceso" },
  { value: "DELIVERED", label: "Entregada" },
  { value: "CANCELLED", label: "Cancelada" },
];

const BILLING_STATUSES = [
  { value: "NOT_INVOICED", label: "No facturada" },
  { value: "PARTIALLY_INVOICED", label: "Parcialmente facturada" },
  { value: "FULLY_INVOICED", label: "Totalmente facturada" },
  { value: "PAID", label: "Pagada" },
];

const EMPTY_FILTERS = {
  search: "",
  customer_id: "",
  status: "ALL",
  date_from: "",
  date_to: "",
  min_total: "",
  max_total: "",
  billing_status: "ALL",
};

export default function OrdersPage() {
  const navigate = useNavigate();

  const {
    filters, setFilter, clearFilters, page, setPage, pageSize, changePageSize,
    data, loading, error, refresh,
  } = usePaginatedList<OrderListItem, typeof EMPTY_FILTERS>(
    "/orders/page", EMPTY_FILTERS, validateFinancialFilters,
  );

  const orders = data?.items ?? [];
  const total = data?.total ?? 0;
  const hasFilters = Object.entries(filters).some(([key, value]) => value.trim() !== "" && (key === "search" || value !== "ALL"));

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h1">Órdenes de trabajo</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Consulta y administra las órdenes generadas desde cotizaciones aceptadas.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          startIcon={<DescriptionOutlined />}
          onClick={() => navigate("/quotations")}
        >
          Ver cotizaciones
        </Button>
      </Box>

      <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
        <Typography sx={{ fontWeight: 600, mb: 2 }}>Filtros de búsqueda</Typography>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(4, minmax(0, 1fr))",
            },
            gap: 2,
          }}
        >
          <TextField
            label="Buscar orden o cliente"
            placeholder="ID o nombre comercial"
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
            label="Estado de la orden"
            size="small"
            value={filters.status}
            onChange={(event) => setFilter("status", event.target.value)}
          >
            <MenuItem value="ALL">Todos los estados</MenuItem>
            {ORDER_STATUSES.map((status) => (
              <MenuItem key={status.value} value={status.value}>
                {status.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label="Estado de facturación"
            size="small"
            value={filters.billing_status}
            onChange={(event) => setFilter("billing_status", event.target.value)}
          >
            <MenuItem value="ALL">Todos los estados</MenuItem>
            {BILLING_STATUSES.map((status) => (
              <MenuItem key={status.value} value={status.value}>
                {status.label}
              </MenuItem>
            ))}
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

        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
            mt: 2,
          }}
        >
          <Typography variant="body2" color="text.secondary">
            {loading ? "Consultando..." : `${total} ${total === 1 ? "orden" : "órdenes"}`}
          </Typography>

          <Button
            color="inherit"
            size="small"
            startIcon={<RestartAltOutlined />}
            disabled={!hasFilters}
            onClick={clearFilters}
          >
            Limpiar filtros
          </Button>
        </Box>
      </Paper>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => refresh()}
            >
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <Box
          sx={{
            display: "grid",
            placeItems: "center",
            minHeight: 250,
          }}
        >
          <CircularProgress />
        </Box>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table sx={{ minWidth: 1130 }}>
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>Cliente</TableCell>
                <TableCell>Fecha de creación</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Facturación</TableCell>
                <TableCell align="right">Subtotal</TableCell>
                <TableCell align="right">Impuesto</TableCell>
                <TableCell align="right">Total</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {orders.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    align="center"
                    sx={{ py: 6, color: "text.secondary" }}
                  >
                    {error ? "No se pudo consultar el listado."
                      : hasFilters ? "No se encontraron órdenes con esos filtros."
                      : "No hay órdenes registradas. Las órdenes se generan desde cotizaciones aceptadas."}
                  </TableCell>
                </TableRow>
              ) : (
                orders.map((order) => (
                  <TableRow
                    key={order.id}
                    hover
                    role="link"
                    tabIndex={0}
                    onClick={() => navigate(`/orders/${order.id}`)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        navigate(`/orders/${order.id}`);
                      }
                    }}
                    sx={{ cursor: "pointer" }}
                  >
                    <TableCell>
                      <Typography title={order.id} variant="body2">
                        {order.id.slice(0, 8)}
                      </Typography>
                    </TableCell>

                    <TableCell>
                      {order.customer_name ?? `Cliente ${order.customer_id.slice(0, 8)}`}
                    </TableCell>

                    <TableCell>
                      {formatDateTime(order.created_at)}
                    </TableCell>

                    <TableCell>
                      <OrderStatusChip status={order.status} />
                    </TableCell>

                    <TableCell>
                      <BillingStatusChip status={order.billing_status} />
                    </TableCell>

                    <TableCell align="right">
                      {formatMoney(order.subtotal, order.currency)}
                    </TableCell>

                    <TableCell align="right">
                      {formatMoney(order.tax, order.currency)}
                    </TableCell>

                    <TableCell align="right">
                      <Typography sx={{ fontWeight: 600 }}>
                        {formatMoney(order.total, order.currency)}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {!error && data && (
            <ListPagination total={total} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={changePageSize} />
          )}
        </TableContainer>
      )}
    </Box>
  );
}

function OrderStatusChip({ status }: { status: string }) {
  const labels: Record<string, string> = {
    CREATED: "Creada",
    IN_PROGRESS: "En proceso",
    DELIVERED: "Entregada",
    CANCELLED: "Cancelada",
  };

  const color =
    status === "DELIVERED"
      ? "success"
      : status === "CANCELLED"
        ? "error"
        : status === "IN_PROGRESS"
          ? "primary"
          : "default";

  return (
    <Chip
      size="small"
      variant="outlined"
      label={labels[status] ?? status}
      color={color}
    />
  );
}

function BillingStatusChip({ status }: { status: string }) {
  const labels: Record<string, string> = {
    NOT_INVOICED: "No facturada",
    PARTIALLY_INVOICED: "Parcialmente facturada",
    FULLY_INVOICED: "Totalmente facturada",
    PAID: "Pagada",
  };

  const color =
    status === "PAID"
      ? "success"
      : status === "FULLY_INVOICED"
        ? "info"
        : status === "PARTIALLY_INVOICED"
          ? "warning"
          : "default";

  return (
    <Chip
      size="small"
      variant="outlined"
      label={labels[status] ?? status}
      color={color}
    />
  );
}

function formatMoney(value: string, currency: string): string {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return `${currency} ${value}`;
  }

  return `${currency} ${amount.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

