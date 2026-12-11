import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Paper,
  Snackbar,
  Typography,
} from "@mui/material";

import CheckCircleOutlineOutlined from "@mui/icons-material/CheckCircleOutlineOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";

import {
  getOrderProfitability,
  markOrderAsPaid,
  type OrderProfitability,
} from "./orderFinancialApi";

interface Props {
  orderId: string;
  billingStatus: string;
  canEdit: boolean;
  refreshKey?: number;
  onPaid?: () => void | Promise<void>;
}

function formatMoney(value: number, currency: string): string {
  return `${currency} ${value.toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPercentage(value: number): string {
  return `${value.toLocaleString("es-MX", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export default function OrderFinancialSection({
  orderId,
  billingStatus,
  canEdit,
  refreshKey = 0,
  onPaid,
}: Props) {
  const [profitability, setProfitability] = useState<OrderProfitability | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProfitability(): Promise<void> {
      setLoading(true);
      setError(null);

      try {
        const data = await getOrderProfitability(orderId);
        if (active) setProfitability(data);
      } catch (err) {
        if (!active) return;
        setProfitability(null);
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo consultar el resultado de la orden.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProfitability();

    return () => {
      active = false;
    };
  }, [orderId, refreshKey, reloadKey]);

  const revenue = Number(profitability?.revenue ?? 0);
  const expenses = Number(profitability?.expenses ?? 0);
  const profit = Number(profitability?.profit ?? 0);
  const validAmounts = [revenue, expenses, profit].every(Number.isFinite);
  const currency = profitability?.currency ?? "MXN";
  const margin = revenue > 0 ? (profit / revenue) * 100 : null;

  const isPaid = billingStatus === "PAID";
  const canMarkPaid = canEdit && billingStatus === "FULLY_INVOICED";

  async function handleMarkPaid(): Promise<void> {
    if (!canMarkPaid || saving) return;

    setSaving(true);
    setPaymentError(null);

    try {
      await markOrderAsPaid(orderId);
      setConfirmOpen(false);
      setSuccessMessage("La orden fue marcada como pagada.");

      try {
        await onPaid?.();
      } catch {
        setPaymentError(
          "El pago quedó registrado, pero no se pudo actualizar la vista. Recarga la orden.",
        );
      }
    } catch (err) {
      setPaymentError(
        err instanceof Error
          ? err.message
          : "No se pudo marcar la orden como pagada.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper variant="outlined" sx={{ p: 3, mt: 3, width: "100%" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography variant="h2">Resultado y cobro de la orden</Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
            Costos directos registrados y estado del cobro
          </Typography>
        </Box>
        <Button
          startIcon={<RefreshOutlined />}
          variant="outlined"
          color="inherit"
          disabled={loading}
          onClick={() => setReloadKey((value) => value + 1)}
        >
          Actualizar
        </Button>
      </Box>

      <Divider sx={{ my: 2 }} />

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : !profitability || !validAmounts ? (
        <Alert severity="error">El backend devolvió importes no válidos.</Alert>
      ) : (
        <>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(3, minmax(0, 1fr))",
              },
              gap: 2,
            }}
          >
            <Box sx={{ bgcolor: "action.hover", p: 2.5, borderRadius: 2 }}>
              <Typography color="text.secondary" variant="body2">
                Valor de la orden
              </Typography>
              <Typography sx={{ mt: 1, fontSize: 22, fontWeight: 700 }}>
                {formatMoney(revenue, currency)}
              </Typography>
            </Box>
            <Box sx={{ bgcolor: "action.hover", p: 2.5, borderRadius: 2 }}>
              <Typography color="text.secondary" variant="body2">
                Gastos directos
              </Typography>
              <Typography sx={{ mt: 1, fontSize: 22, fontWeight: 700 }}>
                {formatMoney(expenses, currency)}
              </Typography>
            </Box>
            <Box sx={{ bgcolor: "action.hover", p: 2.5, borderRadius: 2 }}>
              <Typography color="text.secondary" variant="body2">
                Resultado estimado
              </Typography>
              <Typography
                sx={{
                  mt: 1,
                  fontSize: 22,
                  fontWeight: 700,
                  color: profit < 0 ? "error.main" : "text.primary",
                }}
              >
                {formatMoney(profit, currency)}
              </Typography>
              {margin !== null && (
                <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
                  Margen: {formatPercentage(margin)}
                </Typography>
              )}
            </Box>
          </Box>
          <Typography color="text.secondary" variant="caption" sx={{ display: "block", mt: 2 }}>
            Resultado calculado con el valor de la orden y los gastos registrados.
            No representa efectivo cobrado ni utilidad contable definitiva; todavía no incluye
            todos los gastos generales de la empresa.
          </Typography>
        </>
      )}

      <Divider sx={{ my: 3 }} />

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography sx={{ fontWeight: 700, mb: 1 }}>Estado de cobro</Typography>
          <Chip
            size="small"
            variant="outlined"
            color={isPaid ? "success" : "default"}
            label={
              isPaid
                ? "Pagada"
                : billingStatus === "FULLY_INVOICED"
                  ? "Totalmente facturada · Cobro pendiente de confirmar"
                  : "Sin cobro confirmado"
            }
          />
          <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>
            {isPaid
              ? "Se confirmó manualmente el pago completo de esta orden."
              : billingStatus === "FULLY_INVOICED"
                ? "Cuando el cliente haya liquidado el total, confirma el pago."
                : "La orden debe estar totalmente facturada para marcarla como pagada."}
          </Typography>
        </Box>

        {canMarkPaid && (
          <Button
            variant="contained"
            startIcon={<CheckCircleOutlineOutlined />}
            onClick={() => {
              setPaymentError(null);
              setConfirmOpen(true);
            }}
          >
            Marcar como pagada
          </Button>
        )}
      </Box>

      {paymentError && (
        <Alert severity="warning" sx={{ mt: 2 }} onClose={() => setPaymentError(null)}>
          {paymentError}
        </Alert>
      )}

      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!saving) setConfirmOpen(false);
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Confirmar cobro de la orden</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Confirmas que el cliente ya liquidó por completo esta orden?
            Esta operación la marcará como pagada en el ERP. No registra movimientos bancarios.
          </DialogContentText>
          {paymentError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {paymentError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button color="inherit" disabled={saving} onClick={() => setConfirmOpen(false)}>
            Volver
          </Button>
          <Button
            color="success"
            variant="contained"
            disabled={saving}
            onClick={() => void handleMarkPaid()}
          >
            {saving ? "Confirmando..." : "Confirmar pago"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={3500}
        onClose={() => setSuccessMessage(null)}
        message={successMessage}
      />
    </Paper>
  );
}
