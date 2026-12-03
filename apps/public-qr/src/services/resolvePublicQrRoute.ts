import type { PublicQrListing, QrListingRepository } from "../domain/listing";

export type PublicQrRouteResult =
  | {
      status: 200;
      listing: PublicQrListing;
    }
  | {
      status: 404;
      code: string;
      errorTitle: string;
      errorMessage: string;
    };

const VALID_CODE_PATTERN = /^[A-Za-z0-9-]{3,32}$/;

/**
 * Resolves GET /p/:code to either a verified property sheet (200) or the documented 404 view.
 */
export async function resolvePublicQrRoute(
  rawCode: string | undefined,
  repository: QrListingRepository
): Promise<PublicQrRouteResult> {
  const code = (rawCode ?? "").trim();

  if (!VALID_CODE_PATTERN.test(code)) {
    return {
      status: 404,
      code: code || "unknown",
      errorTitle: "Property QR Code Not Found",
      errorMessage:
        "This street QR code is invalid, malformed, or has expired. Please scan a valid ESPACIO plaque.",
    };
  }

  const listing = await repository.findByCode(code);
  if (!listing) {
    return {
      status: 404,
      code,
      errorTitle: "Property QR Code Not Found",
      errorMessage:
        "No verified property is currently associated with this QR code. It may have been archived or expired.",
    };
  }

  return {
    status: 200,
    listing,
  };
}
