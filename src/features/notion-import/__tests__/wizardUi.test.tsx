import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { StepPreviewExport } from "../components/StepPreviewExport";
import { StepSelectHierarchy } from "../components/StepSelectHierarchy";
import type { ParsedNotionDocument } from "../types";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function renderIntoDom(node: ReactNode) {
  const container = document.createElement("div");
  document.body.appendChild(container);

  let root: Root;
  act(() => {
    root = createRoot(container);
    root.render(node);
  });

  return {
    container,
    cleanup: () => {
      act(() => {
        root.unmount();
      });
      document.body.removeChild(container);
    },
  };
}

const parsedFixture: ParsedNotionDocument = {
  headings: [
    {
      id: "h-1",
      level: 1,
      title: "Unidad 1",
      parentId: null,
      childrenIds: [],
      order: 1,
    },
  ],
  toggles: [
    {
      id: "t-1",
      title: "Pregunta A",
      titleHtml: "Pregunta A",
      contentHtml: "<p>Respuesta A</p>",
      contentText: "Respuesta A",
      headingIds: ["h-1"],
      headingPath: ["Unidad 1"],
      order: 1,
      imageCount: 0,
    },
    {
      id: "t-2",
      title: "Pregunta suelta",
      titleHtml: "Pregunta suelta",
      contentHtml: "<p>Respuesta suelta</p>",
      contentText: "Respuesta suelta",
      headingIds: [],
      headingPath: [],
      order: 2,
      imageCount: 0,
    },
  ],
  warnings: [],
  totalImages: 0,
};

describe("wizard UI components", () => {
  it("StepSelectHierarchy dispara handlers clave y habilita continuar con selección", () => {
    const onToggleSelection = vi.fn();
    const onHeadingSelection = vi.fn();
    const onSelectOnlyHeading = vi.fn();
    const onSelectAll = vi.fn();
    const onClearSelection = vi.fn();
    const onContinue = vi.fn();

    const { container, cleanup } = renderIntoDom(
      <StepSelectHierarchy
        parsed={parsedFixture}
        selectedToggleIds={[]}
        onToggleSelection={onToggleSelection}
        onHeadingSelection={onHeadingSelection}
        onSelectOnlyHeading={onSelectOnlyHeading}
        onSelectAll={onSelectAll}
        onClearSelection={onClearSelection}
        onContinue={onContinue}
      />,
    );

    const selectAllButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent?.includes("Seleccionar todo"));
    const clearButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Limpiar selección"),
    );
    const continueButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent?.includes("Continuar a exportación"));

    expect(selectAllButton).toBeTruthy();
    expect(clearButton).toBeTruthy();
    expect(continueButton).toBeTruthy();

    act(() => {
      selectAllButton?.click();
      clearButton?.click();
    });

    expect(onSelectAll).toHaveBeenCalledTimes(1);
    expect(onClearSelection).toHaveBeenCalledTimes(1);
    expect(continueButton?.hasAttribute("disabled")).toBe(true);

    const onlyHeadingButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent?.includes("Solo este título"));

    expect(onlyHeadingButton).toBeTruthy();

    act(() => {
      onlyHeadingButton?.click();
    });

    expect(onSelectOnlyHeading).toHaveBeenCalledWith("h-1");

    const headingCheckbox = Array.from(
      container.querySelectorAll("input[type='checkbox']"),
    )[0] as HTMLInputElement;

    act(() => {
      headingCheckbox.click();
    });

    expect(onHeadingSelection).toHaveBeenCalledWith("h-1", true);

    cleanup();
  });

  it("StepPreviewExport respeta bloqueo por exportación y habilita export cuando aplica", () => {
    const onDeckNameChange = vi.fn();
    const onBack = vi.fn();
    const onExport = vi.fn();

    const { container, cleanup } = renderIntoDom(
      <StepPreviewExport
        deckName="Mazo Demo"
        selectedCount={1}
        cards={[
          {
            deck: "Mazo Demo",
            front: "Front",
            back: "<p>Back</p>",
            tags: "tag",
            sourceToggleId: "t-1",
          },
        ]}
        isExporting={true}
        onDeckNameChange={onDeckNameChange}
        onBack={onBack}
        onExport={onExport}
      />,
    );

    const buttons = Array.from(container.querySelectorAll("button"));
    const backButton = buttons.find((button) =>
      button.textContent?.includes("Volver a selección"),
    );
    const exportButton = buttons.find((button) =>
      button.textContent?.includes("Generando mazo..."),
    );

    expect(backButton?.hasAttribute("disabled")).toBe(true);
    expect(exportButton?.hasAttribute("disabled")).toBe(true);

    cleanup();

    const enabled = renderIntoDom(
      <StepPreviewExport
        deckName="Mazo Demo"
        selectedCount={1}
        cards={[
          {
            deck: "Mazo Demo",
            front: "Front",
            back: "<p>Back</p>",
            tags: "tag",
            sourceToggleId: "t-1",
          },
        ]}
        isExporting={false}
        onDeckNameChange={onDeckNameChange}
        onBack={onBack}
        onExport={onExport}
      />,
    );

    const exportEnabled = Array.from(
      enabled.container.querySelectorAll("button"),
    ).find((button) =>
      button.textContent?.includes("Descargar mazo Anki (.apkg)"),
    );

    expect(exportEnabled?.hasAttribute("disabled")).toBe(false);

    act(() => {
      exportEnabled?.click();
    });

    expect(onExport).toHaveBeenCalledTimes(1);

    enabled.cleanup();
  });
});
