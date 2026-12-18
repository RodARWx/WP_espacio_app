import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { EQUIPMENT_PRESETS } from "../data/mockProperties";
import type { PropertyCatalogItem, SpaceFitItemInput } from "../types/catalog";
import { evaluateSpaceFit } from "../utils/spaceFitEvaluator";

interface SpaceFitDrawerProps {
  property: PropertyCatalogItem | null;
  onClose: () => void;
}

const VERDICT_META = {
  FITS: {
    label: "Apto — Ingresa sin bloqueos",
    badgeClass: "property-badge--verified",
    barColor: "var(--c-success)",
  },
  TIGHT_FIT: {
    label: "Holgura ajustada (< 12 cm)",
    badgeClass: "property-badge--warning",
    barColor: "var(--c-warning)",
  },
  ACCESS_BOTTLENECK: {
    label: "Cuello de botella (INV-02)",
    badgeClass: "property-badge--danger",
    barColor: "var(--c-danger)",
  },
} as const;

export function SpaceFitDrawer({ property, onClose }: SpaceFitDrawerProps) {
  const [items, setItems] = useState<SpaceFitItemInput[]>([
    { id: "init-1", ...EQUIPMENT_PRESETS[0] },
  ]);
  const [name, setName] = useState("");
  const [length, setLength] = useState("1.20");
  const [width, setWidth] = useState("0.80");
  const [height, setHeight] = useState("1.80");

  if (!property) return null;

  const summary = evaluateSpaceFit(property, items);
  const overallMeta = VERDICT_META[summary.overallVerdict];

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    const l = Number(length);
    const w = Number(width);
    const h = Number(height);
    if (!name.trim() || Number.isNaN(l) || Number.isNaN(w) || Number.isNaN(h)) return;
    if (l <= 0 || w <= 0 || h <= 0) return;

    setItems((prev) => [
      ...prev,
      { id: `${Date.now()}`, name: name.trim(), length: l, width: w, height: h },
    ]);
    setName("");
  };

  const handleAddPreset = (preset: Omit<SpaceFitItemInput, "id">) => {
    setItems((prev) => [...prev, { id: `${Date.now()}-${preset.name}`, ...preset }]);
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spacefit-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <div>
            <span className={`property-badge ${overallMeta.badgeClass}`}>
              {overallMeta.label}
            </span>
            <h2 id="spacefit-drawer-title" style={{ margin: "8px 0 2px", fontSize: 19 }}>
              {property.title}
            </h2>
            <p style={{ margin: 0, fontSize: 12, color: "var(--c-muted)" }}>
              Puerta principal: <strong>{property.accessSpecs.mainDoorWidth.toFixed(2)} m</strong>{" "}
              &times; <strong>{property.accessSpecs.mainDoorHeight.toFixed(2)} m</strong> &bull;
              Piso {property.accessSpecs.floorLevel}
              {property.accessSpecs.hasElevator ? " (Con ascensor)" : " (Sin ascensor)"}
            </p>
          </div>
          <button
            type="button"
            className="catalog-btn catalog-btn--ghost"
            onClick={onClose}
            aria-label="Cerrar evaluador Space-Fit"
          >
            Cerrar
          </button>
        </div>

        <div className="drawer-body">
          <section>
            <h3 className="drawer-section-title">Ambientes verificados (INV-01)</h3>
            <div className="room-list">
              {property.rooms.map((room) => (
                <div key={room.name} className="room-chip">
                  <div className="room-chip__name">{room.name}</div>
                  <div className="room-chip__dims">
                    {room.length}m &times; {room.width}m &times; {room.height}m ({room.usableArea} m&sup2;)
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="drawer-section-title">Agregar equipo o mobiliario a evaluar</h3>
            <div className="preset-row">
              {EQUIPMENT_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="catalog-pill-btn"
                  onClick={() => handleAddPreset(preset)}
                >
                  + {preset.name} ({preset.length}&times;{preset.width}m)
                </button>
              ))}
            </div>

            <form className="add-item-form" onSubmit={handleAddItem}>
              <div className="catalog-field">
                <label className="catalog-field__label" htmlFor="sf-name">
                  Equipo
                </label>
                <input
                  id="sf-name"
                  className="catalog-field__input"
                  placeholder="Ej. Camilla dental"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="catalog-field">
                <label className="catalog-field__label" htmlFor="sf-len">
                  Largo (m)
                </label>
                <input
                  id="sf-len"
                  type="number"
                  step="0.05"
                  min="0.1"
                  className="catalog-field__input"
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                />
              </div>
              <div className="catalog-field">
                <label className="catalog-field__label" htmlFor="sf-wid">
                  Ancho (m)
                </label>
                <input
                  id="sf-wid"
                  type="number"
                  step="0.05"
                  min="0.1"
                  className="catalog-field__input"
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                />
              </div>
              <div className="catalog-field">
                <label className="catalog-field__label" htmlFor="sf-hei">
                  Alto (m)
                </label>
                <input
                  id="sf-hei"
                  type="number"
                  step="0.05"
                  min="0.1"
                  className="catalog-field__input"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                />
              </div>
              <button type="submit" className="catalog-btn catalog-btn--primary">
                Agregar
              </button>
            </form>
          </section>

          <section>
            <h3 className="drawer-section-title">
              Resultado Space-Fit ({items.length} {items.length === 1 ? "ítem" : "ítems"})
            </h3>
            {items.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--c-muted)", margin: 0 }}>
                Agrega al menos un equipo para calcular la holgura de acceso.
              </p>
            ) : (
              <div className="fit-result-list">
                {summary.evaluations.map((ev) => {
                  const meta = VERDICT_META[ev.verdict];
                  const passingWidth = Math.min(ev.item.length, ev.item.width);
                  const ratioPct = Math.min(
                    100,
                    Math.max(8, Math.round((passingWidth / property.accessSpecs.mainDoorWidth) * 100))
                  );
                  return (
                    <div key={ev.item.id} className="fit-result-card">
                      <div className="fit-result-card__top">
                        <div>
                          <strong>{ev.item.name}</strong>{" "}
                          <span style={{ fontSize: 12, color: "var(--c-muted)" }}>
                            ({ev.item.length}m &times; {ev.item.width}m &times; {ev.item.height}m)
                          </span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className={`property-badge ${meta.badgeClass}`}>
                            {ev.doorClearanceM >= 0
                              ? `+${ev.doorClearanceM.toFixed(2)} m`
                              : `${ev.doorClearanceM.toFixed(2)} m`}
                          </span>
                          <button
                            type="button"
                            className="catalog-btn catalog-btn--ghost"
                            style={{ height: 28, padding: "0 8px", fontSize: 11 }}
                            onClick={() => handleRemoveItem(ev.item.id)}
                          >
                            Quitar
                          </button>
                        </div>
                      </div>
                      <div className="fit-bar-track" aria-hidden="true">
                        <div
                          className="fit-bar-fill"
                          style={{ width: `${ratioPct}%`, background: meta.barColor }}
                        />
                      </div>
                      <div style={{ fontSize: 12, color: "var(--c-ink-2)" }}>{ev.reason}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="drawer-footer">
          {property.qrCode ? (
            <a
              href={`http://localhost:4321/p/${encodeURIComponent(property.qrCode)}`}
              target="_blank"
              rel="noreferrer"
              className="catalog-btn catalog-btn--secondary"
            >
              Ficha QR ({property.qrCode}) &#8599;
            </a>
          ) : (
            <span style={{ fontSize: 12, color: "var(--c-muted)" }}>
              Sin QR público asignado
            </span>
          )}
          <Link to={`/visits?propertyId=${encodeURIComponent(property.spaceId)}`} className="catalog-btn catalog-btn--primary">
            Agendar Visita Verificada
          </Link>
        </div>
      </div>
    </div>
  );
}
