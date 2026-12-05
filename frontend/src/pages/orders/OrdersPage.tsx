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

import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";

import { useNavigate } from "react-router";

import { getCustomer } from "../customers/customersApi";
import { formatDateTime } from "../../utils/formatDateTime";
import { getOrders, type OrderDetail } from "./ordersApi";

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

export default function OrdersPage() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [customerNames, setCustomerNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [customerFilter, setCustomerFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [billingFilter, setBillingFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [minTotal, setMinTotal] = useState("");
  const [maxTotal, setMaxTotal] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      setLoading(true);
      setError(null);
      setOrders([]);
      setCustomerNames({});

      try {
        const data = await getOrders();

        if (!active) {
          return;
        }

        setOrders(data);

        const customerIds = [
          ...new Set(data.map((order) => order.customer_id)),
        ];

        const customers = await Promise.all(
          customerIds.map(async (customerId) => {
            try {
              const customer = await getCustomer(customerId);

              return {
                id: customerId,
                name: customer.business_name,
              };
            } catch {
              return {
                id: customerId,
                name: `Cliente ${customerId.slice(0, 8)}`,
              };
            }
          }),
        );

        if (!active) {
          return;
        }

        setCustomerNames(
          Object.fromEntries(
            customers.map((customer) => [customer.id, customer.name]),
          ),
        );
      } catch (err) {
        if (!active) {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las órdenes.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadOrders();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const customers = [
    ...new Set(orders.map((order) => order.customer_id)),
  ].sort((a, b) =>
    (customerNames[a] ?? a).localeCompare(
      customerNames[b] ?? b,
      "es-MX",
    ),
  );

  const searchText = search.trim().toLocaleLowerCase("es-MX");
  const minAmount = minTotal.trim() === "" ? null : Number(minTotal);
  const maxAmount = maxTotal.trim() === "" ? null : Number(maxTotal);

  const filteredOrders = orders
    .filter((order) => {
      const customerName = customerNames[order.customer_id] ?? "";
      const localDate = getMexicoCityDate(order.created_at);
      const amount = Number(order.total);

      const matchesSearch =
        !searchText ||
        order.id.toLocaleLowerCase("es-MX").includes(searchText) ||
        order.customer_id.toLocaleLowerCase("es-MX").includes(searchText) ||
        customerName.toLocaleLowerCase("es-MX").includes(searchText);

      const matchesCustomer =
        customerFilter === "ALL" ||
        order.customer_id === customerFilter;

      const matchesStatus =
        statusFilter === "ALL" || order.status === statusFilter;

      const matchesBilling =
        billingFilter === "ALL" || order.billing_status === billingFilter;

      const matchesFrom =
        !dateFrom || (localDate !== null && localDate >= dateFrom);

      const matchesTo =
        !dateTo || (localDate !== null && localDate <= dateTo);

      const matchesMin =
        minAmount === null ||
        (!Number.isNaN(minAmount) && amount >= minAmount);

      const matchesMax =
        maxAmount === null ||
        (!Number.isNaN(maxAmount) && amount <= maxAmount);

      return (
        matchesSearch &&
        matchesCustomer &&
        matchesStatus &&
        matchesBilling &&
        matchesFrom &&
        matchesTo &&
        matchesMin &&
        matchesMax
      );
    })
    .sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : -Infinity;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : -Infinity;
      return dateB - dateA;
    });

  const hasFilters = Boolean(
    search ||
      customerFilter !== "ALL" ||
      statusFilter !== "ALL" ||
      billingFilter !== "ALL" ||
      dateFrom ||
      dateTo ||
      minTotal ||
      maxTotal,
  );

  function clearFilters() {
    setSearch("");
    setCustomerFilter("ALL");
    setStatusFilter("ALL");
    setBillingFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setMinTotal("");
    setMaxTotal("");
  }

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
            {customers.map((customerId) => (
              <MenuItem key={customerId} value={customerId}>
                {customerNames[customerId] ?? `Cliente ${customerId.slice(0, 8)}`}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            label="Estado de la orden"
            size="small"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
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
            value={billingFilter}
            onChange={(event) => setBillingFilter(event.target.value)}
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
            {filteredOrders.length} {filteredOrders.length === 1 ? "orden" : "órdenes"}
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
              onClick={() => setReloadKey((value) => value + 1)}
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
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    align="center"
                    sx={{ py: 6, color: "text.secondary" }}
                  >
                    {orders.length === 0
                      ? "No hay órdenes registradas. Las órdenes se generan desde cotizaciones aceptadas."
                      : "No se encontraron órdenes con esos filtros."}
                  </TableCell>
                </TableRow>
              ) : (
                filteredOrders.map((order) => (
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
                      {customerNames[order.customer_id] ??
                        `Cliente ${order.customer_id.slice(0, 8)}`}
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

function getMexicoCityDate(value: string | null): string | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const parts = new Intl.DateTimeFormat("es-MX", {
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
