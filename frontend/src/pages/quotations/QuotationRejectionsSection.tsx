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
  getQuotationRejections,
  type QuotationRejection,
} from "./quotationsApi";


interface Props {
  quotationId: string;
  refreshKey: number;
}


export default function QuotationRejectionsSection({
  quotationId,
  refreshKey,
}: Props) {
  const [rejections, setRejections] =
    useState<QuotationRejection[]>([]);

  const [userNames, setUserNames] =
    useState<Record<string, string>>({});

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [reloadKey, setReloadKey] =
    useState(0);


  useEffect(() => {
    let active = true;

    async function loadRejections() {
      setLoading(true);
      setError(null);

      try {
        const data =
          await getQuotationRejections(quotationId);

        if (!active) {
          return;
        }

        const sorted = [...data].sort(
          (a, b) =>
            new Date(b.rejected_at).getTime() -
            new Date(a.rejected_at).getTime(),
        );

        setRejections(sorted);

        const uniqueUserIds = [
          ...new Set(
            sorted.map(
              (rejection) => rejection.rejected_by,
            ),
          ),
        ];

        const users = await Promise.all(
          uniqueUserIds.map(async (userId) => {
            try {
              const user =
                await getUserDisplay(userId);

              return {
                id: userId,
                name: user.name,
              };
            } catch {
              return {
                id: userId,
                name: "Usuario no disponible",
              };
            }
          }),
        );

        if (!active) {
          return;
        }

        const names: Record<string, string> = {};

        for (const user of users) {
          names[user.id] = user.name;
        }

        setUserNames(names);

      } catch (err) {
        if (!active) {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "No se pudo consultar el historial.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRejections();

    return () => {
      active = false;
    };
  }, [quotationId, refreshKey, reloadKey]);


  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        mt: 3,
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
          Historial de rechazos
        </Typography>

        <Chip
          label={`${rejections.length} rechazos`}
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
            py: 4,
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

      ) : rejections.length === 0 ? (
        <Typography color="text.secondary">
          Esta cotización no tiene rechazos registrados.
        </Typography>

      ) : (
        <Stack spacing={1.5}>
          {rejections.map((rejection, index) => (
            <Accordion
              key={rejection.id}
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
                expandIcon={
                  <ExpandMoreOutlined />
                }
              >
                <Box
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    pr: 2,
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 600,
                    }}
                  >
                    Rechazo #{rejections.length - index}
                  </Typography>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      mt: 0.5,
                    }}
                  >
                    {formatDateTime(
                      rejection.rejected_at,
                    )}
                  </Typography>
                </Box>
              </AccordionSummary>


              <AccordionDetails>
                <Divider sx={{ mb: 2 }} />

                <Stack spacing={2.5}>
                  <Box>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        mb: 0.5,
                      }}
                    >
                      Motivo del rechazo
                    </Typography>

                    <Typography
                      sx={{
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {rejection.reason}
                    </Typography>
                  </Box>

                  <Divider />

                  <Box>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        mb: 0.5,
                      }}
                    >
                      Registrado por
                    </Typography>

                    <Typography
                      sx={{
                        fontWeight: 500,
                      }}
                    >
                      {userNames[rejection.rejected_by] ??
                        "Usuario no disponible"}
                    </Typography>
                  </Box>
                </Stack>
              </AccordionDetails>
            </Accordion>
          ))}
        </Stack>
      )}
    </Paper>
  );
}