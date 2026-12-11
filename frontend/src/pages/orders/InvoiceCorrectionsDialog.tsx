import { useEffect, useState } from "react";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";

import { getUserDisplay } from "../../api/usersApi";
import { formatDateTime } from "../../utils/formatDateTime";
import { getInvoiceCorrections, type InvoiceCorrection } from "./invoicesApi";

interface Props {
  open: boolean;
  invoiceId: string | null;
  invoiceFolio: string;
  onClose: () => void;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function formatMoney(value: string | number, currency: string): string {
  return `${currency} ${Number(value).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function InvoiceCorrectionsDialog({
  open,
  invoiceId,
  invoiceFolio,
  onClose,
}: Props) {
  const [corrections, setCorrections] = useState<InvoiceCorrection[]>([]);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open || !invoiceId) return;

    let active = true;
    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const data = await getInvoiceCorrections(invoiceId!);
        if (!active) return;
        setCorrections([...data].sort((a, b) => b.corrected_at.localeCompare(a.corrected_at)));
        const ids = [...new Set(data.map((item) => item.corrected_by))];
        const names = await Promise.all(ids.map(async (id) => {
          try {
            const user = await getUserDisplay(id);
            return [id, user.name] as const;
          } catch {
            return [id, "Usuario no disponible"] as const;
          }
        }));
        if (active) setUserNames(Object.fromEntries(names));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "No se pudo consultar el historial.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [open, invoiceId, reloadKey]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Historial de correcciones · {invoiceFolio}</DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        ) : error ? (
          <Alert severity="error" action={
            <Button color="inherit" size="small" onClick={() => setReloadKey((value) => value + 1)}>
              Reintentar
            </Button>
          }>{error}</Alert>
        ) : corrections.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 2 }}>
            Esta factura no tiene correcciones registradas.
          </Typography>
        ) : (
          <Stack spacing={2}>
            {corrections.map((item) => (
              <Paper key={item.id} variant="outlined" sx={{ p: 2.5 }}>
                <Stack spacing={1.5}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
                    <Typography sx={{ fontWeight: 700 }}>
                      {userNames[item.corrected_by] ?? "Usuario no disponible"}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTime(item.corrected_at)}
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    Motivo: {item.reason}
                  </Typography>
                  <Divider />
                  {item.old_folio !== item.new_folio && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Folio</Typography>
                      <Typography variant="body2">{item.old_folio} → {item.new_folio}</Typography>
                    </Box>
                  )}
                  {item.old_invoice_date !== item.new_invoice_date && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Fecha</Typography>
                      <Typography variant="body2">{formatDate(item.old_invoice_date)} → {formatDate(item.new_invoice_date)}</Typography>
                    </Box>
                  )}
                  {Number(item.old_total) !== Number(item.new_total) && (
                    <Box>
                      <Typography variant="caption" color="text.secondary">Importe</Typography>
                      <Typography variant="body2">
                        {formatMoney(item.old_total, item.currency)} → {formatMoney(item.new_total, item.currency)}
                      </Typography>
                    </Box>
                  )}
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button color="inherit" onClick={onClose}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
}
