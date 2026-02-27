import type { AnkiCard } from "../types";

interface StepPreviewExportProps {
  deckName: string;
  selectedCount: number;
  cards: AnkiCard[];
  isExporting: boolean;
  onDeckNameChange: (value: string) => void;
  onBack: () => void;
  onExport: () => void | Promise<void>;
}

export function StepPreviewExport({
  deckName,
  selectedCount,
  cards,
  isExporting,
  onDeckNameChange,
  onBack,
  onExport,
}: StepPreviewExportProps) {
  const canExport =
    deckName.trim().length > 0 && cards.length > 0 && !isExporting;

  return (
    <section className="card">
      <h2>Paso 3 · Nombre de mazo y exportación</h2>
      <p className="muted">
        Seleccionados para exportar: {selectedCount} toggles
      </p>

      <label className="field">
        Nombre del mazo
        <input
          type="text"
          value={deckName}
          onChange={(event) => onDeckNameChange(event.target.value)}
          placeholder="Ej: Histología - Parcial 1"
        />
      </label>

      <div className="actions">
        <button
          type="button"
          className="ghost"
          onClick={onBack}
          disabled={isExporting}
        >
          Volver a selección
        </button>
        <button type="button" disabled={!canExport} onClick={onExport}>
          {isExporting ? "Generando mazo..." : "Descargar mazo Anki (.apkg)"}
        </button>
      </div>

      <h3>Vista previa ({Math.min(cards.length, 5)} tarjetas)</h3>
      <div className="preview-list">
        {cards.slice(0, 5).map((card) => (
          <details key={card.sourceToggleId} className="preview-item">
            <summary>
              <strong>{card.front}</strong>
            </summary>
            <div>
              <strong>Back:</strong>
              <div
                className="preview-html"
                dangerouslySetInnerHTML={{ __html: card.back }}
              />
            </div>
            <p>
              <strong>Tags:</strong> {card.tags || "-"}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
