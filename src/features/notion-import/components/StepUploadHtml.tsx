import { useRef, type ChangeEvent } from "react";

interface StepUploadHtmlProps {
  sourceName: string | null;
  isLoading: boolean;
  error: string | null;
  warnings: string[];
  onZipLoaded: (file: File) => Promise<void>;
}

export function StepUploadHtml({
  sourceName,
  isLoading,
  error,
  warnings,
  onZipLoaded,
}: StepUploadHtmlProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    await onZipLoaded(file);

    event.target.value = "";
  };

  return (
    <section className="card">
      <h2>Paso 1 · Cargar ZIP de Notion</h2>
      <p className="muted">
        Sube el ZIP exportado en HTML desde Notion para conservar texto e
        imágenes.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept=".zip,application/zip"
        onChange={handleFileChange}
        className="hidden-input"
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isLoading}
      >
        {isLoading ? "Procesando ZIP..." : "Seleccionar archivo ZIP"}
      </button>

      {sourceName && <p className="ok">ZIP cargado: {sourceName}</p>}
      {error && <p className="error">{error}</p>}

      {warnings.length > 0 && (
        <div className="warnings">
          {warnings.map((warning) => (
            <p key={warning}>⚠️ {warning}</p>
          ))}
        </div>
      )}
    </section>
  );
}
