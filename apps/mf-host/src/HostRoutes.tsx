import { useState, type FormEvent } from "react";
import "./styles/host.css";

interface HostProperty {
  spaceId: string;
  title: string;
  zone: string;
  monthlyRent: number;
  areaSqm: number;
  doorWidthM: number;
  status: "AVAILABLE" | "ARCHIVED";
  qrCode: string;
}

interface HostSlot {
  id: string;
  propertyTitle: string;
  windowLabel: string;
  enabled: boolean;
}

const INITIAL_HOST_PROPERTIES: HostProperty[] = [
  {
    spaceId: "550e8400-e29b-41d4-a716-446655440001",
    title: "North Logistics Studio & Showroom",
    zone: "Quito - Av. Amazonas & Rumipamba",
    monthlyRent: 850,
    areaSqm: 78.5,
    doorWidthM: 1.85,
    status: "AVAILABLE",
    qrCode: "ESP-2026-01",
  },
  {
    spaceId: "550e8400-e29b-41d4-a716-446655440002",
    title: "La Carolina Compact Tech Office",
    zone: "Quito - La Carolina",
    monthlyRent: 620,
    areaSqm: 54.0,
    doorWidthM: 1.2,
    status: "AVAILABLE",
    qrCode: "ESP-UIO-102",
  },
];

const INITIAL_SLOTS: HostSlot[] = [
  { id: "hs-1", propertyTitle: "La Carolina Compact Tech Office", windowLabel: "Mañana · 09:30 – 10:00", enabled: true },
  { id: "hs-2", propertyTitle: "La Carolina Compact Tech Office", windowLabel: "Mañana · 15:00 – 15:30", enabled: true },
  { id: "hs-3", propertyTitle: "North Logistics Studio & Showroom", windowLabel: "Sábado · 10:00 – 10:30", enabled: true },
];

/**
 * Federated Landlord / Host Operations remote (INV-01, INV-05, Bilateral QR Check-In).
 */
export function HostRoutes() {
  const [tab, setTab] = useState<"properties" | "slots" | "checkin">("properties");
  const [properties, setProperties] = useState<HostProperty[]>(INITIAL_HOST_PROPERTIES);
  const [slots, setSlots] = useState<HostSlot[]>(INITIAL_SLOTS);

  // New Property Form (INV-01)
  const [title, setTitle] = useState("");
  const [zone, setZone] = useState("Quito - Iñaquito");
  const [rent, setRent] = useState("720");
  const [area, setArea] = useState("48");
  const [doorWidth, setDoorWidth] = useState("1.10");
  const [pubMessage, setPubMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Check-In QR Validator
  const [tokenInput, setTokenInput] = useState("ESP-CHK-8F4A-102");
  const [checkInResult, setCheckInResult] = useState<{ ok: boolean; text: string } | null>(null);

  const handlePublish = (e: FormEvent) => {
    e.preventDefault();
    const r = Number(rent);
    const a = Number(area);
    const d = Number(doorWidth);

    if (!title.trim() || r <= 0 || a <= 0 || d < 0.3) {
      setPubMessage({
        ok: false,
        text: "INV_01_SPATIAL_INCOMPLETE: Ingresa título, renta > 0, área > 0 y ancho de puerta >= 0.30 m.",
      });
      return;
    }

    const code = `ESP-NEW-${Math.floor(100 + Math.random() * 899)}`;
    setProperties((prev) => [
      {
        spaceId: `sp-${Date.now()}`,
        title: title.trim(),
        zone: zone.trim(),
        monthlyRent: r,
        areaSqm: a,
        doorWidthM: d,
        status: "AVAILABLE",
        qrCode: code,
      },
      ...prev,
    ]);
    setTitle("");
    setPubMessage({
      ok: true,
      text: `Propiedad publicada con INV-01 verificado. Código QR asignado: ${code}.`,
    });
  };

  const toggleArchive = (spaceId: string) => {
    setProperties((prev) =>
      prev.map((p) =>
        p.spaceId === spaceId
          ? { ...p, status: p.status === "AVAILABLE" ? "ARCHIVED" : "AVAILABLE" }
          : p
      )
    );
  };

  const toggleSlot = (id: string) => {
    setSlots((prev) => prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  };

  const handleValidateCheckIn = (e: FormEvent) => {
    e.preventDefault();
    const normalized = tokenInput.trim().toUpperCase();
    if (normalized.startsWith("ESP-CHK-") && normalized.length >= 12) {
      setCheckInResult({
        ok: true,
        text: `Token ${normalized} validado. Estado actualizado a CHECKED_IN y depósito Escrow listo para liquidación.`,
      });
    } else {
      setCheckInResult({
        ok: false,
        text: `INVALID_CHECKIN_TOKEN: El código "${normalized}" no corresponde a una visita CONFIRMED activa.`,
      });
    }
  };

  return (
    <section className="host-page" data-testid="mf-host-remote">
      <header className="host-header">
        <div>
          <p className="host-header__eyebrow">Portal del Arrendador (ROLE_LANDLORD)</p>
          <h1 className="host-header__title">Propiedades, Franjas y Check-In QR</h1>
          <p className="host-header__subtitle">
            Publica locales con cotas verificadas (INV-01), administra franjas y valida visitas en sitio.
          </p>
        </div>

        <div className="host-tabs" role="tablist" aria-label="Secciones del arrendador">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "properties"}
            className={`host-tab ${tab === "properties" ? "host-tab--active" : ""}`}
            onClick={() => setTab("properties")}
          >
            Propiedades ({properties.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "slots"}
            className={`host-tab ${tab === "slots" ? "host-tab--active" : ""}`}
            onClick={() => setTab("slots")}
          >
            Franjas Horarias
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "checkin"}
            className={`host-tab ${tab === "checkin" ? "host-tab--active" : ""}`}
            onClick={() => setTab("checkin")}
          >
            Check-In QR
          </button>
        </div>
      </header>

      {tab === "properties" && (
        <div className="host-grid">
          <div className="host-card">
            <h2 className="host-section-title">Tus espacios publicados</h2>
            <div className="host-list">
              {properties.map((p) => (
                <article key={p.spaceId} className="host-prop-item">
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong>{p.title}</strong>
                      <span
                        className={`host-badge ${
                          p.status === "AVAILABLE" ? "host-badge--available" : "host-badge--closed"
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--h-muted)", marginTop: 4 }}>
                      {p.zone} &bull; ${p.monthlyRent}/mes &bull; {p.areaSqm} m&sup2; &bull; Puerta{" "}
                      {p.doorWidthM.toFixed(2)} m &bull; QR: <code>{p.qrCode}</code>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`host-btn ${
                      p.status === "AVAILABLE" ? "host-btn--danger" : "host-btn--secondary"
                    }`}
                    onClick={() => toggleArchive(p.spaceId)}
                  >
                    {p.status === "AVAILABLE" ? "Cerrar (INV-05)" : "Reactivar"}
                  </button>
                </article>
              ))}
            </div>
          </div>

          <form className="host-card host-card--accent" onSubmit={handlePublish}>
            <h2 className="host-section-title">Publicar espacio (Validación INV-01)</h2>

            {pubMessage && (
              <div className={`host-alert ${pubMessage.ok ? "host-alert--ok" : "host-alert--err"}`}>
                {pubMessage.text}
              </div>
            )}

            <div className="host-form-grid">
              <div className="host-field host-field--full">
                <label className="host-field__label" htmlFor="host-title">
                  Título comercial
                </label>
                <input
                  id="host-title"
                  className="host-input"
                  placeholder="Ej. Local Técnico Avenida Naciones Unidas"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="host-field host-field--full">
                <label className="host-field__label" htmlFor="host-zone">
                  Zona / Dirección
                </label>
                <input
                  id="host-zone"
                  className="host-input"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                />
              </div>

              <div className="host-field">
                <label className="host-field__label" htmlFor="host-rent">
                  Renta mensual (USD)
                </label>
                <input
                  id="host-rent"
                  type="number"
                  className="host-input"
                  value={rent}
                  onChange={(e) => setRent(e.target.value)}
                />
              </div>

              <div className="host-field">
                <label className="host-field__label" htmlFor="host-area">
                  Área útil (m&sup2;)
                </label>
                <input
                  id="host-area"
                  type="number"
                  step="0.5"
                  className="host-input"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                />
              </div>

              <div className="host-field host-field--full">
                <label className="host-field__label" htmlFor="host-door">
                  Ancho puerta principal (m)
                </label>
                <input
                  id="host-door"
                  type="number"
                  step="0.05"
                  className="host-input"
                  value={doorWidth}
                  onChange={(e) => setDoorWidth(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" className="host-btn host-btn--accent">
              Publicar con medidas verificadas (INV-01)
            </button>
          </form>
        </div>
      )}

      {tab === "slots" && (
        <div className="host-card">
          <h2 className="host-section-title">Disponibilidad de visitas (TimeSlots)</h2>
          <div className="host-list">
            {slots.map((s) => (
              <div key={s.id} className="host-prop-item">
                <div>
                  <strong>{s.windowLabel}</strong>
                  <div style={{ fontSize: 12, color: "var(--h-muted)" }}>{s.propertyTitle}</div>
                </div>
                <button
                  type="button"
                  className={`host-btn ${s.enabled ? "host-btn--accent" : "host-btn--secondary"}`}
                  onClick={() => toggleSlot(s.id)}
                >
                  {s.enabled ? "Habilitada" : "Pausada"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "checkin" && (
        <form className="host-card host-card--accent" style={{ maxWidth: 580 }} onSubmit={handleValidateCheckIn}>
          <h2 className="host-section-title">Validador Bilateral QR en Sitio</h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--h-ink-2)" }}>
            Ingresa o escanea el token presentado por el inquilino al llegar a la visita para registrar el check-in.
          </p>

          <div className="host-field">
            <label className="host-field__label" htmlFor="checkin-token">
              Token de visita (VisitCheckInToken)
            </label>
            <input
              id="checkin-token"
              className="host-input"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
            />
          </div>

          {checkInResult && (
            <div className={`host-alert ${checkInResult.ok ? "host-alert--ok" : "host-alert--err"}`}>
              {checkInResult.text}
            </div>
          )}

          <button type="submit" className="host-btn host-btn--primary">
            Validar Check-In Bilateral
          </button>
        </form>
      )}
    </section>
  );
}

export default HostRoutes;
