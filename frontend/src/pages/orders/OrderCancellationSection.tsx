import { useEffect, useState } from "react";

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";

import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";

import { getUserDisplay } from "../../api/usersApi";
import { formatDateTime } from "../../utils/formatDateTime";

import {
  getOrderCancellation,
  type OrderCancellation,
} from "./ordersApi";

interface Props {
  orderId: string;
}

export default function OrderCancellationSection({
  orderId,
}: Props) {
  const [cancellation, setCancellation] =
    useState<OrderCancellation | null>(null);

  const [userName, setUserName] =
    useState("Usuario no disponible");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadCancellation() {
      setLoading(true);
      setError(null);
      setCancellation(null);
      setUserName("Usuario no disponible");

      try {
        const data = await getOrderCancellation(orderId);

        if (!active) {
          return;
        }

        setCancellation(data);

        if (data) {
          try {
            const user = await getUserDisplay(
              data.cancelled_by,
            );

            if (active) {
              setUserName(user.name);
            }
          } catch {
            if (active) {
              setUserName("Usuario no disponible");
            }
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo consultar la cancelación.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadCancellation();

    return () => {
      active = false;
    };
  }, [orderId, reloadKey]);

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        mt: 3,
        width: "100%",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Typography variant="h2">
          Cancelación de la orden
        </Typography>

        <Chip
          label="Cancelada"
          color="error"
          size="small"
          variant="outlined"
        />
      </Box>

      <Divider sx={{ my: 2 }} />

      {loading ? (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            py: 3,
          }}
        >
          <CircularProgress size={28} />
        </Box>
      ) : error ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              color="inherit"
              onClick={() =>
                setReloadKey((value) => value + 1)
              }
            >
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      ) : !cancellation ? (
        <Typography color="text.secondary">
          No existe un registro de motivo para
          esta cancelación.
        </Typography>
      ) : (
        <Accordion
          disableGutters
          elevation={0}
          sx={{
            border: "1px solid",
            borderColor: "divider",
            borderRadius: "8px !important",
            overflow: "hidden",
            "&::before": {
              display: "none",
            },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreOutlined />}
          >
            <Box>
              <Typography sx={{ fontWeight: 600 }}>
                Detalle de cancelación
              </Typography>

              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.5 }}
              >
                {formatDateTime(
                  cancellation.cancelled_at,
                )}
              </Typography>
            </Box>
          </AccordionSummary>

          <AccordionDetails>
            <Divider sx={{ mb: 2 }} />

            <Stack spacing={2}>
              <Box>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 0.5 }}
                >
                  Motivo de cancelación
                </Typography>

                <Typography
                  sx={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                  }}
                >
                  {cancellation.reason}
                </Typography>
              </Box>

              <Divider />

              <Box>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 0.5 }}
                >
                  Registrada por
                </Typography>

                <Typography sx={{ fontWeight: 500 }}>
                  {userName}
                </Typography>
              </Box>
            </Stack>
          </AccordionDetails>
        </Accordion>
      )}
    </Paper>
  );
}