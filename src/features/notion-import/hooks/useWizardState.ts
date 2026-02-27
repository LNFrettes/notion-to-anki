import { useEffect, useMemo, useState } from "react";
import { mapTogglesToAnkiCards } from "../mappers/ankiMapper";
import {
  getToggleIdsForHeading,
  toggleIdsFromHeading,
  toggleSingle,
} from "../mappers/selectionMapper";
import { parseNotionZip } from "../parser/notionZipParser";
import type { AnkiCard, ParsedNotionDocument, WizardState } from "../types";

const initialState: WizardState = {
  step: 1,
  sourceName: null,
  sourceKind: "zip",
  parsed: null,
  selection: {
    selectedToggleIds: [],
  },
  deckName: "",
  isLoading: false,
  mediaAssets: [],
  error: null,
};

export function useWizardState() {
  const [state, setState] = useState<WizardState>(initialState);

  const selectedToggles = useMemo(() => {
    if (!state.parsed) {
      return [];
    }

    const selectedSet = new Set(state.selection.selectedToggleIds);
    return state.parsed.toggles.filter((toggle) => selectedSet.has(toggle.id));
  }, [state.parsed, state.selection.selectedToggleIds]);

  const ankiCards: AnkiCard[] = useMemo(() => {
    if (!state.deckName.trim()) {
      return [];
    }
    return mapTogglesToAnkiCards(selectedToggles, state.deckName.trim());
  }, [selectedToggles, state.deckName]);

  const setStep = (step: WizardState["step"]) => {
    setState((prev) => ({ ...prev, step }));
  };

  const setDeckName = (deckName: string) => {
    setState((prev) => ({ ...prev, deckName }));
  };

  const cleanupMediaUrls = (mediaAssets: WizardState["mediaAssets"]) => {
    mediaAssets.forEach((asset) => {
      URL.revokeObjectURL(asset.objectUrl);
    });
  };

  useEffect(() => {
    return () => {
      cleanupMediaUrls(state.mediaAssets);
    };
  }, [state.mediaAssets]);

  const parseZipFile = async (file: File) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    let parsed: ParsedNotionDocument;
    let mediaAssets: WizardState["mediaAssets"] = [];

    try {
      const result = await parseNotionZip(file);
      parsed = result.parsed;
      mediaAssets = result.mediaAssets;
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo procesar el ZIP cargado.",
        isLoading: false,
      }));
      return;
    }

    const allToggleIds = parsed.toggles.map((toggle) => toggle.id);

    setState((prev) => {
      return {
        ...prev,
        sourceName: file.name,
        sourceKind: "zip",
        parsed,
        selection: {
          selectedToggleIds: allToggleIds,
        },
        mediaAssets,
        isLoading: false,
        error: null,
        step: parsed.toggles.length > 0 ? 2 : 1,
      };
    });
  };

  const updateToggleSelection = (toggleId: string, checked: boolean) => {
    setState((prev) => ({
      ...prev,
      selection: {
        selectedToggleIds: toggleSingle(
          prev.selection.selectedToggleIds,
          toggleId,
          checked,
        ),
      },
    }));
  };

  const updateHeadingSelection = (headingId: string, checked: boolean) => {
    if (!state.parsed) {
      return;
    }

    setState((prev) => ({
      ...prev,
      selection: {
        selectedToggleIds: toggleIdsFromHeading(
          state.parsed as ParsedNotionDocument,
          prev.selection.selectedToggleIds,
          headingId,
          checked,
        ),
      },
    }));
  };

  const selectOnlyHeading = (headingId: string) => {
    if (!state.parsed) {
      return;
    }

    setState((prev) => ({
      ...prev,
      selection: {
        selectedToggleIds: getToggleIdsForHeading(
          state.parsed as ParsedNotionDocument,
          headingId,
        ),
      },
    }));
  };

  const clearSelection = () => {
    setState((prev) => ({
      ...prev,
      selection: {
        selectedToggleIds: [],
      },
    }));
  };

  const selectAll = () => {
    setState((prev) => ({
      ...prev,
      selection: {
        selectedToggleIds:
          prev.parsed?.toggles.map((toggle) => toggle.id) ?? [],
      },
    }));
  };

  return {
    state,
    selectedToggles,
    ankiCards,
    setStep,
    setDeckName,
    parseZipFile,
    updateToggleSelection,
    updateHeadingSelection,
    selectOnlyHeading,
    clearSelection,
    selectAll,
  };
}
