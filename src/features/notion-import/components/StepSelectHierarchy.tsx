import { useMemo } from "react";
import {
  getToggleIdsForHeading,
  getUngroupedToggles,
  isHeadingFullySelected,
} from "../mappers/selectionMapper";
import type { HeadingNode, ParsedNotionDocument, ToggleNode } from "../types";

interface StepSelectHierarchyProps {
  parsed: ParsedNotionDocument;
  selectedToggleIds: string[];
  onToggleSelection: (toggleId: string, checked: boolean) => void;
  onHeadingSelection: (headingId: string, checked: boolean) => void;
  onSelectOnlyHeading: (headingId: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onContinue: () => void;
}

function buildChildMap(headings: HeadingNode[]) {
  const map = new Map<string | null, HeadingNode[]>();

  headings.forEach((heading) => {
    const key = heading.parentId;
    const current = map.get(key) ?? [];
    current.push(heading);
    map.set(key, current);
  });

  map.forEach((children) => {
    children.sort((a, b) => a.order - b.order);
  });

  return map;
}

function getDirectToggles(toggles: ToggleNode[], headingId: string) {
  return toggles
    .filter(
      (toggle) => toggle.headingIds[toggle.headingIds.length - 1] === headingId,
    )
    .sort((a, b) => a.order - b.order);
}

export function StepSelectHierarchy({
  parsed,
  selectedToggleIds,
  onToggleSelection,
  onHeadingSelection,
  onSelectOnlyHeading,
  onSelectAll,
  onClearSelection,
  onContinue,
}: StepSelectHierarchyProps) {
  const selectedSet = useMemo(
    () => new Set(selectedToggleIds),
    [selectedToggleIds],
  );

  const childrenByParent = useMemo(
    () => buildChildMap(parsed.headings),
    [parsed.headings],
  );

  const ungroupedToggles = useMemo(
    () => getUngroupedToggles(parsed).sort((a, b) => a.order - b.order),
    [parsed],
  );

  const canContinue = selectedToggleIds.length > 0;

  const renderHeadingNode = (heading: HeadingNode, depth: number) => {
    const headingToggleIds = getToggleIdsForHeading(parsed, heading.id);
    const selectedInHeading = headingToggleIds.filter((id) =>
      selectedSet.has(id),
    ).length;
    const allSelected = isHeadingFullySelected(
      parsed,
      selectedToggleIds,
      heading.id,
    );
    const hasAnySelected = selectedInHeading > 0;
    const directToggles = getDirectToggles(parsed.toggles, heading.id);
    const children = childrenByParent.get(heading.id) ?? [];

    return (
      <li key={heading.id} style={{ marginTop: 12 }}>
        <div
          style={{
            marginLeft: depth * 16,
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            padding: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(event) =>
                  onHeadingSelection(heading.id, event.target.checked)
                }
              />
              <strong>
                H{heading.level} · {heading.title}
              </strong>
            </label>

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <small>
                {selectedInHeading}/{headingToggleIds.length} seleccionados
              </small>
              <button
                type="button"
                onClick={() => onSelectOnlyHeading(heading.id)}
                disabled={headingToggleIds.length === 0}
              >
                Solo este título
              </button>
            </div>
          </div>

          {!allSelected && hasAnySelected && (
            <p style={{ marginTop: 8, marginBottom: 0, color: "#6b7280" }}>
              Selección parcial dentro de este título.
            </p>
          )}

          {directToggles.length > 0 && (
            <ul style={{ marginTop: 10, paddingLeft: 0, listStyle: "none" }}>
              {directToggles.map((toggle) => (
                <li key={toggle.id} style={{ marginTop: 8 }}>
                  <label
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedSet.has(toggle.id)}
                      onChange={(event) =>
                        onToggleSelection(toggle.id, event.target.checked)
                      }
                    />
                    <span>{toggle.title || "(Toggle sin título)"}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>

        {children.length > 0 && (
          <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
            {children.map((child) => renderHeadingNode(child, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <section className="card">
      <h2>Paso 2 · Seleccionar contenido</h2>
      <p className="muted">
        Marca títulos completos o toggles individuales para construir el mazo.
      </p>

      <div
        className="actions"
        style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
      >
        <button type="button" className="ghost" onClick={onSelectAll}>
          Seleccionar todo
        </button>
        <button type="button" className="ghost" onClick={onClearSelection}>
          Limpiar selección
        </button>
        <span style={{ alignSelf: "center" }}>
          {selectedToggleIds.length} de {parsed.toggles.length} toggles
          seleccionados
        </span>
      </div>

      {parsed.headings.length > 0 ? (
        <ul style={{ marginTop: 12, padding: 0, listStyle: "none" }}>
          {(childrenByParent.get(null) ?? []).map((rootHeading) =>
            renderHeadingNode(rootHeading, 0),
          )}
        </ul>
      ) : (
        <p className="muted">No se detectaron títulos, solo toggles sueltos.</p>
      )}

      {ungroupedToggles.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <h3>Toggles sin título</h3>
          <ul style={{ listStyle: "none", padding: 0 }}>
            {ungroupedToggles.map((toggle) => (
              <li key={toggle.id} style={{ marginTop: 8 }}>
                <label
                  style={{ display: "flex", alignItems: "center", gap: 8 }}
                >
                  <input
                    type="checkbox"
                    checked={selectedSet.has(toggle.id)}
                    onChange={(event) =>
                      onToggleSelection(toggle.id, event.target.checked)
                    }
                  />
                  <span>{toggle.title || "(Toggle sin título)"}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="actions" style={{ marginTop: 18 }}>
        <button type="button" onClick={onContinue} disabled={!canContinue}>
          Continuar a exportación
        </button>
      </div>
    </section>
  );
}
