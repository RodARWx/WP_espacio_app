import type { PublicQrListing, QrListingRepository } from "../domain/listing";

const VALID_PUBLIC_CODE = /^[A-Za-z0-9][A-Za-z0-9-]{2,63}$/;

export class QrBackendUnavailableError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "QrBackendUnavailableError";
    this.status = status;
  }
}

interface RawRoomDto {
  name?: string;
  length?: number;
  width?: number;
  height?: number;
}

interface RawAccessSpecificationDto {
  mainDoorWidth?: number;
  mainDoorHeight?: number;
  floorLevel?: number;
  hasElevator?: boolean;
}

interface RawAuditDto {
  createdAt?: string;
  updatedAt?: string;
}

interface RawPublicPropertyDto {
  code?: string;
  qrCode?: string;
  propertyId?: string;
  title?: string;
  address?: string;
  zone?: string;
  city?: string;
  propertyKind?: string;
  monthlyRentUsd?: number;
  monthlyRent?: number;
  monthlyRentCents?: number;
  usableAreaSqm?: number;
  clearHeightM?: number;
  accessWidthM?: number;
  verifiedAt?: string;
  status?: string;
  highlights?: unknown;
  rooms?: RawRoomDto[];
  accessSpecification?: RawAccessSpecificationDto;
  audit?: RawAuditDto;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildHighlights(raw: RawPublicPropertyDto): string[] {
  if (Array.isArray(raw.highlights)) {
    const cleaned = raw.highlights
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .map((item) => item.trim());
    if (cleaned.length > 0) {
      return cleaned;
    }
  }

  const generated: string[] = [];
  if (raw.propertyKind) {
    generated.push(`Space category: ${raw.propertyKind}`);
  }
  if (Array.isArray(raw.rooms) && raw.rooms.length > 0) {
    generated.push(`Verified spatial measurements across ${raw.rooms.length} room(s) (INV-01)`);
  }
  if (raw.accessSpecification) {
    const elevatorText = raw.accessSpecification.hasElevator
      ? "Elevator access available"
      : `Floor level ${raw.accessSpecification.floorLevel ?? 0}`;
    if (typeof raw.accessSpecification.mainDoorHeight === "number") {
      generated.push(
        `Main door clearance: ${raw.accessSpecification.mainDoorWidth ?? 0} m x ${raw.accessSpecification.mainDoorHeight} m (${elevatorText})`
      );
    } else {
      generated.push(elevatorText);
    }
  }
  if (generated.length === 0) {
    generated.push("Verified ESPACIO street-QR property record");
  }
  return generated;
}

/**
 * Normalizes either a dedicated public QR DTO or backend PropertyResponse DTO
 * into {@link PublicQrListing}. Returns null for soft-deleted properties.
 */
export function mapPublicPropertyToQrListing(
  payload: unknown,
  fallbackCode: string
): PublicQrListing | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }

  const raw = payload as RawPublicPropertyDto;
  if (raw.status === "DELETED") {
    return null;
  }

  const code = (raw.code ?? raw.qrCode ?? raw.propertyId ?? fallbackCode).trim();
  const title = raw.title?.trim() || `ESPACIO Property ${code}`;
  const address = raw.address?.trim() || raw.zone?.trim() || "Verified ESPACIO Location";
  const city = raw.city?.trim() || "Ecuador";

  const monthlyRentUsd =
    typeof raw.monthlyRentUsd === "number"
      ? roundTwo(raw.monthlyRentUsd)
      : typeof raw.monthlyRent === "number"
        ? roundTwo(raw.monthlyRent)
        : typeof raw.monthlyRentCents === "number"
          ? roundTwo(raw.monthlyRentCents / 100)
          : 0;

  let usableAreaSqm = typeof raw.usableAreaSqm === "number" ? roundTwo(raw.usableAreaSqm) : 0;
  let clearHeightM = typeof raw.clearHeightM === "number" ? roundTwo(raw.clearHeightM) : 0;

  if (Array.isArray(raw.rooms) && raw.rooms.length > 0) {
    if (usableAreaSqm <= 0) {
      const computedArea = raw.rooms.reduce((sum, room) => {
        const l = typeof room.length === "number" && room.length > 0 ? room.length : 0;
        const w = typeof room.width === "number" && room.width > 0 ? room.width : 0;
        return sum + l * w;
      }, 0);
      usableAreaSqm = roundTwo(computedArea);
    }
    if (clearHeightM <= 0) {
      const positiveHeights = raw.rooms
        .map((room) => room.height)
        .filter((h): h is number => typeof h === "number" && h > 0);
      if (positiveHeights.length > 0) {
        clearHeightM = roundTwo(Math.min(...positiveHeights));
      }
    }
  }

  const accessWidthM =
    typeof raw.accessWidthM === "number"
      ? roundTwo(raw.accessWidthM)
      : typeof raw.accessSpecification?.mainDoorWidth === "number"
        ? roundTwo(raw.accessSpecification.mainDoorWidth)
        : 0;

  const rawDate = raw.verifiedAt ?? raw.audit?.updatedAt ?? raw.audit?.createdAt ?? "";
  const verifiedAt = rawDate ? rawDate.slice(0, 10) : "Verified";

  return {
    code,
    title,
    address,
    city,
    monthlyRentUsd,
    usableAreaSqm,
    clearHeightM,
    accessWidthM,
    verifiedAt,
    highlights: buildHighlights(raw),
  };
}

/**
 * Live HTTP adapter calling the unauthenticated public QR endpoint
 * `GET /api/v1/public/properties/{code}` (GPWP-160 / S4-BE-05 GPWP-146).
 */
export class HttpQrListingRepository implements QrListingRepository {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(
    baseUrl = "",
    fetchImpl: typeof fetch = (input, init) => globalThis.fetch(input, init)
  ) {
    this.baseUrl = baseUrl.trim().replace(/\/+$/, "");
    this.fetchImpl = fetchImpl;
  }

  async findByCode(rawCode: string): Promise<PublicQrListing | null> {
    const code = rawCode.trim();
    if (!VALID_PUBLIC_CODE.test(code)) {
      return null;
    }

    const path = `/api/v1/public/properties/${encodeURIComponent(code)}`;
    const url = this.baseUrl ? `${this.baseUrl}${path}` : path;

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });
    } catch (error) {
      throw new QrBackendUnavailableError(
        error instanceof Error && error.message
          ? error.message
          : "Network failure calling public property endpoint"
      );
    }

    if (response.status === 404 || response.status === 410) {
      return null;
    }

    if (!response.ok) {
      throw new QrBackendUnavailableError(
        `Public property endpoint returned HTTP ${response.status}`,
        response.status
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new QrBackendUnavailableError("Invalid JSON returned by public property endpoint");
    }

    return mapPublicPropertyToQrListing(payload, code);
  }
}
