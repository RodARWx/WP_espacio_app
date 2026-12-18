import type { PropertyCatalogItem, SpaceFitItemInput } from "../types/catalog";

export const MOCK_PROPERTIES: PropertyCatalogItem[] = [
  {
    spaceId: "550e8400-e29b-41d4-a716-446655440001",
    qrCode: "ESP-2026-01",
    title: "North Logistics Studio & Showroom",
    description:
      "Local comercial en planta baja con doble puerta de acceso, tablero trifásico y altura libre ideal para exhibición o estudio técnico.",
    zone: "Quito - Av. Amazonas & Rumipamba",
    propertyKind: "WAREHOUSE_STUDIO",
    monthlyRent: 850,
    currency: "USD",
    status: "AVAILABLE",
    verifiedAt: "2026-11-28",
    accessSpecs: {
      mainDoorWidth: 1.85,
      mainDoorHeight: 2.5,
      windowWidth: 3.2,
      windowHeight: 2.1,
      floorLevel: 0,
      hasElevator: false,
    },
    rooms: [
      { name: "Showroom Principal", length: 8.5, width: 6.2, height: 3.4, usableArea: 52.7 },
      { name: "Área de Carga / Taller", length: 5.0, width: 5.16, height: 3.4, usableArea: 25.8 },
    ],
    highlights: [
      "Acceso directo a nivel de calle con doble hoja (1.85 m)",
      "Acometida trifásica y fibra óptica instalada",
      "Medidas espaciales verificadas (INV-01)",
    ],
  },
  {
    spaceId: "550e8400-e29b-41d4-a716-446655440002",
    qrCode: "ESP-UIO-102",
    title: "La Carolina Compact Tech Office",
    description:
      "Oficina técnica compacta con sala de reuniones acústica y control biométrico 24/7 en el corredor financiero.",
    zone: "Quito - La Carolina",
    propertyKind: "COMMERCIAL_RETAIL",
    monthlyRent: 620,
    currency: "USD",
    status: "AVAILABLE",
    verifiedAt: "2026-11-29",
    accessSpecs: {
      mainDoorWidth: 1.2,
      mainDoorHeight: 2.25,
      windowWidth: 2.4,
      windowHeight: 1.4,
      floorLevel: 1,
      hasElevator: true,
    },
    rooms: [
      { name: "Open Studio", length: 7.5, width: 5.2, height: 2.9, usableArea: 39.0 },
      { name: "Sala Acústica", length: 3.75, width: 4.0, height: 2.9, usableArea: 15.0 },
    ],
    highlights: [
      "Acceso biométrico 24/7 y ascensor de carga",
      "Sala de reuniones con vidrio acústico incluida",
      "Medidas espaciales verificadas (INV-01)",
    ],
  },
  {
    spaceId: "550e8400-e29b-41d4-a716-446655440003",
    title: "Estudio Clínico / Estética — González Suárez",
    description:
      "Espacio luminoso en planta baja adaptado para consultorio odontológico, cabina estética o laboratorio limpio.",
    zone: "Quito - González Suárez",
    propertyKind: "COMMERCIAL_RETAIL",
    monthlyRent: 740,
    currency: "USD",
    status: "AVAILABLE",
    verifiedAt: "2026-12-02",
    accessSpecs: {
      mainDoorWidth: 0.85,
      mainDoorHeight: 2.15,
      windowWidth: 2.1,
      windowHeight: 1.6,
      floorLevel: 0,
      hasElevator: false,
    },
    rooms: [
      { name: "Cabina Clínica", length: 5.5, width: 4.2, height: 2.75, usableArea: 23.1 },
      { name: "Recepción", length: 4.0, width: 3.8, height: 2.75, usableArea: 15.2 },
    ],
    highlights: [
      "Puntos de agua y desagüe en cabina principal",
      "Puerta estándar de 0.85 m (evaluar equipos anchos)",
      "Iluminación natural frontal",
    ],
  },
  {
    spaceId: "550e8400-e29b-41d4-a716-446655440004",
    title: "Loft Residencial Modular — Cumbayá",
    description:
      "Loft de doble altura pensado para vivienda + estudio creativo con acceso amplio en segundo piso.",
    zone: "Quito - Cumbayá",
    propertyKind: "RESIDENTIAL",
    monthlyRent: 690,
    currency: "USD",
    status: "AVAILABLE",
    verifiedAt: "2026-12-04",
    accessSpecs: {
      mainDoorWidth: 1.05,
      mainDoorHeight: 2.2,
      windowWidth: 3.0,
      windowHeight: 2.2,
      floorLevel: 2,
      hasElevator: true,
    },
    rooms: [
      { name: "Sala / Estudio", length: 6.8, width: 5.5, height: 3.2, usableArea: 37.4 },
      { name: "Dormitorio", length: 4.4, width: 4.0, height: 2.8, usableArea: 17.6 },
    ],
    highlights: [
      "Ascensor amplio y pasillo de 1.50 m",
      "Doble altura en área social (3.20 m)",
      "Estacionamiento cubierto incluido",
    ],
  },
  {
    spaceId: "550e8400-e29b-41d4-a716-446655440005",
    title: "Bodega Urbana Last-Mile — Kennedy Norte",
    description:
      "Minibodega logística con portón de 2.20 m, piso epóxico industrial y altura libre de 4.10 m para racks.",
    zone: "Guayaquil - Kennedy Norte",
    propertyKind: "WAREHOUSE_STUDIO",
    monthlyRent: 1150,
    currency: "USD",
    status: "AVAILABLE",
    verifiedAt: "2026-12-05",
    accessSpecs: {
      mainDoorWidth: 2.2,
      mainDoorHeight: 2.8,
      floorLevel: 0,
      hasElevator: false,
    },
    rooms: [
      { name: "Nave Principal", length: 12.0, width: 8.5, height: 4.1, usableArea: 102.0 },
      { name: "Oficina Control", length: 3.5, width: 3.0, height: 2.8, usableArea: 10.5 },
    ],
    highlights: [
      "Portón vehicular ligero de 2.20 m × 2.80 m",
      "Altura libre 4.10 m apta para estantería pesada",
      "Piso epóxico certificado",
    ],
  },
];

export const EQUIPMENT_PRESETS: Omit<SpaceFitItemInput, "id">[] = [
  { name: "Cabina Esterilizadora", length: 0.9, width: 0.7, height: 1.85 },
  { name: "Rack Servidores 42U", length: 1.0, width: 0.8, height: 2.0 },
  { name: "Mesa de Corte Industrial", length: 2.4, width: 1.1, height: 0.85 },
  { name: "Refrigerador Comercial", length: 0.85, width: 0.95, height: 2.1 },
];
