import { useEffect, useState } from "react";

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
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
  getQuotationCancellation,
  type QuotationCancellation,
} from "./quotationsApi";

interface Props {
  quotationId: string;
}

export default function QuotationCancellationSection({
  quotationId,
}: Props) {
  const [cancellation, setCancellation] =
    useState<QuotationCancellation | null>(null);

  const [userName, setUserName] =
    useState("Usuario no disponible");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadCancellation() {
      setLoading(true);
      setError(null);
      setCancellation(null);

      try {
        const data = await getQuotationCancellation(
          quotationId,
        );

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
  }, [quotationId]);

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
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Typography variant="h2">
          Cancelación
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
        <Alert severity="error">
          {error}
        </Alert>
      ) : !cancellation ? (
        <Typography color="text.secondary">
          Esta cotización fue cancelada antes de
          implementar el registro de motivos.
        </Typography>
      ) : (
        <Accordion
          disableGutters
          elevation={0}
          sx={{
            border: "1px solid",
            borderColor: "divider",
            borderRadius: "8px !important",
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
                {formatDateTime(cancellation.cancelled_at)}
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