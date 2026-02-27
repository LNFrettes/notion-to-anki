import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  CssBaseline,
  Paper,
  Stack,
  Step,
  StepLabel,
  Stepper,
  ThemeProvider,
  Typography,
  createTheme,
} from "@mui/material";
import { StepPreviewExport } from "../features/notion-import/components/StepPreviewExport";
import { StepSelectHierarchy } from "../features/notion-import/components/StepSelectHierarchy";
import { StepUploadHtml } from "../features/notion-import/components/StepUploadHtml";
import { useCsvExport } from "../features/notion-import/hooks/useCsvExport";
import { useWizardState } from "../features/notion-import/hooks/useWizardState";

const wizardTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#4f46e5",
    },
    secondary: {
      main: "#8b5cf6",
    },
  },
  shape: {
    borderRadius: 14,
  },
  typography: {
    fontFamily:
      'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h3: {
      fontSize: "1.65rem",
      fontWeight: 700,
    },
  },
});

const steps = [
  "Cargar ZIP",
  "Seleccionar contenido",
  "Vista previa y exportación",
];

export function WizardScreen() {
  const {
    state,
    ankiCards,
    setStep,
    setDeckName,
    parseZipFile,
    updateToggleSelection,
    updateHeadingSelection,
    selectOnlyHeading,
    clearSelection,
    selectAll,
  } = useWizardState();
  const { exportCards } = useCsvExport();

  const [exportError, setExportError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const selectedCount = state.selection.selectedToggleIds.length;

  const quickStats = useMemo(() => {
    if (!state.parsed) {
      return [];
    }

    return [
      `Títulos: ${state.parsed.headings.length}`,
      `Toggles: ${state.parsed.toggles.length}`,
      `Imágenes: ${state.parsed.totalImages}`,
    ];
  }, [state.parsed]);

  const handleExport = async () => {
    setExportError(null);
    setIsExporting(true);

    try {
      await exportCards(ankiCards, state.deckName, state.mediaAssets);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : "No se pudo generar el mazo .apkg.",
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ThemeProvider theme={wizardTheme}>
      <CssBaseline />
      <Box
        sx={{
          minHeight: "100vh",
          py: { xs: 4, md: 7 },
          background:
            "linear-gradient(180deg, rgba(79,70,229,0.10) 0%, rgba(255,255,255,1) 40%)",
        }}
      >
        <Container maxWidth="lg">
          <Stack spacing={3.5}>
            <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 } }}>
              <Stack
                direction={{ xs: "column", md: "row" }}
                alignItems={{ xs: "flex-start", md: "center" }}
                justifyContent="space-between"
                spacing={2}
              >
                <Box>
                  <Typography variant="h3" component="h1">
                    Notion → Anki Wizard
                  </Typography>
                  <Typography
                    variant="body1"
                    color="text.secondary"
                    sx={{ mt: 1 }}
                  >
                    Importa tu export de Notion, selecciona contenido y genera
                    un mazo .apkg listo para Anki.
                  </Typography>
                </Box>
                {state.sourceName && (
                  <Chip
                    color="primary"
                    variant="outlined"
                    label={`ZIP: ${state.sourceName}`}
                  />
                )}
              </Stack>

              {quickStats.length > 0 && (
                <Stack
                  direction="row"
                  flexWrap="wrap"
                  spacing={1}
                  sx={{ mt: 2 }}
                >
                  {quickStats.map((item) => (
                    <Chip key={item} label={item} size="small" />
                  ))}
                </Stack>
              )}

              <Stepper activeStep={state.step - 1} sx={{ mt: 3.5 }}>
                {steps.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
            </Paper>

            {state.step === 1 && (
              <StepUploadHtml
                sourceName={state.sourceName}
                isLoading={state.isLoading}
                error={state.error}
                warnings={state.parsed?.warnings ?? []}
                onZipLoaded={parseZipFile}
              />
            )}

            {state.step === 2 && state.parsed && (
              <StepSelectHierarchy
                parsed={state.parsed}
                selectedToggleIds={state.selection.selectedToggleIds}
                onToggleSelection={updateToggleSelection}
                onHeadingSelection={updateHeadingSelection}
                onSelectOnlyHeading={selectOnlyHeading}
                onSelectAll={selectAll}
                onClearSelection={clearSelection}
                onContinue={() => setStep(3)}
              />
            )}

            {state.step === 3 && (
              <StepPreviewExport
                deckName={state.deckName}
                selectedCount={selectedCount}
                cards={ankiCards}
                isExporting={isExporting}
                onDeckNameChange={setDeckName}
                onBack={() => setStep(2)}
                onExport={handleExport}
              />
            )}

            {state.step > 1 && (
              <Stack direction="row" justifyContent="space-between">
                <Button
                  variant="text"
                  onClick={() => setStep(1)}
                  disabled={state.isLoading || isExporting}
                >
                  Cargar otro ZIP
                </Button>
              </Stack>
            )}

            {exportError && <Alert severity="error">{exportError}</Alert>}
          </Stack>
        </Container>
      </Box>
    </ThemeProvider>
  );
}
