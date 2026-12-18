import { useState } from "react";
import "./styles/admin.css";

interface EscrowEntry {
  escrowId: string;
  bookingId: string;
  propertyTitle: string;
  amountUsd: number;
  status: "HELD" | "RELEASED" | "REFUNDED_100" | "DISPUTED";
  updatedAt: string;
}

interface RbacUser {
  subjectId: string;
  email: string;
  role: "ROLE_TENANT" | "ROLE_LANDLORD" | "ROLE_ADMIN";
}

const INITIAL_LEDGER: EscrowEntry[] = [
  {
    escrowId: "esc-1001",
    bookingId: "bk-9012",
    propertyTitle: "La Carolina Compact Tech Office",
    amountUsd: 25,
    status: "HELD",
    updatedAt: "2026-12-17 18:10",
  },
  {
    escrowId: "esc-1000",
    bookingId: "bk-8994",
    propertyTitle: "North Logistics Studio & Showroom",
    amountUsd: 25,
    status: "RELEASED",
    updatedAt: "2026-12-16 14:25",
  },
  {
    escrowId: "esc-0998",
    bookingId: "bk-8971",
    propertyTitle: "Estudio Clínico / Estética — González Suárez",
    amountUsd: 25,
    status: "DISPUTED",
    updatedAt: "2026-12-15 11:00",
  },
];

const INITIAL_USERS: RbacUser[] = [
  { subjectId: "sub-01a9-tenant", email: "inquilino.demo@espacio.ec", role: "ROLE_TENANT" },
  { subjectId: "sub-02b4-host", email: "arrendador.demo@espacio.ec", role: "ROLE_LANDLORD" },
  { subjectId: "sub-03c8-admin", email: "admin@espacio.ec", role: "ROLE_ADMIN" },
];

const INFRA_LINKS = [
  { name: "API Gateway", url: "http://localhost:8080/actuator/health", port: "8080" },
  { name: "Backend Swagger UI", url: "http://localhost:8081/swagger-ui/index.html", port: "8081" },
  { name: "Keycloak OIDC", url: "http://localhost:8443", port: "8443" },
  { name: "Qdrant Vector DB", url: "http://localhost:6333/dashboard", port: "6333" },
  { name: "n8n Automations", url: "http://localhost:5678", port: "5678" },
];

/**
 * Federated Admin Governance, Escrow Ledger Audit & Observability remote (ROLE_ADMIN).
 */
export function AdminRoutes() {
  const [tab, setTab] = useState<"escrow" | "rbac" | "observability">("escrow");
  const [ledger, setLedger] = useState<EscrowEntry[]>(INITIAL_LEDGER);
  const [users, setUsers] = useState<RbacUser[]>(INITIAL_USERS);

  const heldTotal = ledger
    .filter((e) => e.status === "HELD" || e.status === "DISPUTED")
    .reduce((sum, e) => sum + e.amountUsd, 0);

  const refundedTotal = ledger
    .filter((e) => e.status === "REFUNDED_100")
    .reduce((sum, e) => sum + e.amountUsd, 0);

  const updateEscrowStatus = (escrowId: string, status: EscrowEntry["status"]) => {
    setLedger((prev) => prev.map((e) => (e.escrowId === escrowId ? { ...e, status } : e)));
  };

  const updateUserRole = (subjectId: string, role: RbacUser["role"]) => {
    setUsers((prev) => prev.map((u) => (u.subjectId === subjectId ? { ...u, role } : u)));
  };

  return (
    <section className="admin-page" data-testid="mf-admin-remote">
      <header className="admin-header">
        <div>
          <p className="admin-header__eyebrow">Consola de Gobernanza (ROLE_ADMIN)</p>
          <h1 className="admin-header__title">Auditoría Escrow, RBAC &amp; Observabilidad</h1>
        </div>

        <div className="admin-tabs" role="tablist" aria-label="Secciones de administración">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "escrow"}
            className={`admin-tab ${tab === "escrow" ? "admin-tab--active" : ""}`}
            onClick={() => setTab("escrow")}
          >
            Escrow Ledger
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "rbac"}
            className={`admin-tab ${tab === "rbac" ? "admin-tab--active" : ""}`}
            onClick={() => setTab("rbac")}
          >
            Matriz RBAC
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "observability"}
            className={`admin-tab ${tab === "observability" ? "admin-tab--active" : ""}`}
            onClick={() => setTab("observability")}
          >
            Servicios &amp; Salud
          </button>
        </div>
      </header>

      <div className="admin-kpi-grid">
        <div className="admin-kpi admin-kpi--billing">
          <div className="admin-kpi__label">Escrow en Custodia</div>
          <div className="admin-kpi__value">${heldTotal}.00 USD</div>
        </div>
        <div className="admin-kpi">
          <div className="admin-kpi__label">Reembolsos 100% (INV-04)</div>
          <div className="admin-kpi__value">${refundedTotal}.00 USD</div>
        </div>
        <div className="admin-kpi">
          <div className="admin-kpi__label">Cuentas Auditadas</div>
          <div className="admin-kpi__value">{ledger.length}</div>
        </div>
        <div className="admin-kpi">
          <div className="admin-kpi__label">Usuarios Keycloak</div>
          <div className="admin-kpi__value">{users.length}</div>
        </div>
      </div>

      {tab === "escrow" && (
        <div className="admin-card">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Escrow ID</th>
                <th>Booking</th>
                <th>Propiedad</th>
                <th>Monto</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((row) => (
                <tr key={row.escrowId}>
                  <td><code>{row.escrowId}</code></td>
                  <td><code>{row.bookingId}</code></td>
                  <td>{row.propertyTitle}</td>
                  <td><strong>${row.amountUsd}.00</strong></td>
                  <td>
                    <span
                      className={`admin-badge ${
                        row.status === "HELD"
                          ? "admin-badge--held"
                          : row.status === "RELEASED"
                            ? "admin-badge--released"
                            : row.status === "DISPUTED"
                              ? "admin-badge--disputed"
                              : "admin-badge--refunded"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="admin-btn admin-btn--accent"
                        onClick={() => updateEscrowStatus(row.escrowId, "RELEASED")}
                      >
                        Liberar
                      </button>
                      <button
                        type="button"
                        className="admin-btn"
                        onClick={() => updateEscrowStatus(row.escrowId, "REFUNDED_100")}
                      >
                        Reembolsar 100%
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "rbac" && (
        <div className="admin-card">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Keycloak Subject</th>
                <th>Correo</th>
                <th>Rol Asignado</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.subjectId}>
                  <td><code>{u.subjectId}</code></td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      aria-label={`Rol para ${u.email}`}
                      className="admin-btn"
                      value={u.role}
                      onChange={(e) => updateUserRole(u.subjectId, e.target.value as RbacUser["role"])}
                    >
                      <option value="ROLE_TENANT">ROLE_TENANT</option>
                      <option value="ROLE_LANDLORD">ROLE_LANDLORD</option>
                      <option value="ROLE_ADMIN">ROLE_ADMIN</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "observability" && (
        <div className="admin-card">
          <div className="obs-grid">
            {INFRA_LINKS.map((svc) => (
              <div key={svc.name} className="obs-item">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{svc.name}</strong>
                  <span className="admin-badge admin-badge--released">:{svc.port}</span>
                </div>
                <a
                  href={svc.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "var(--a-primary)", fontSize: 12, fontWeight: 600 }}
                >
                  {svc.url} &#8599;
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default AdminRoutes;
