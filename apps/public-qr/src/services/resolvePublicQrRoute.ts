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
    }
  | {
      status: 503;
      code: string;
      errorTitle: string;
      errorMessage: string;
    };

const VALID_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{2,63}$/;

/**
 * Extracts a street-QR code from either `/p/<code>` pathnames or `/p/?code=<code>` query strings.
 */
export function extractQrCodeFromLocation(pathname: string, search = ""): string {
  const params = new URLSearchParams(search);
  const queryCode = params.get("code");
  if (queryCode && queryCode.trim()) {
    return queryCode.trim();
  }

  const match = pathname.match(/\/p\/([^/?#]+)\/?$/i);
  if (!match?.[1]) {
    return "";
  }

  try {
    return decodeURIComponent(match[1]).trim();
  } catch {
    return match[1].trim();
  }
}

/**
 * Resolves GET /p/:code to a verified property sheet (200), 404 not-found view,
 * or 503 service-unavailable state if the backend cannot be reached.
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

  try {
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
  } catch {
    return {
      status: 503,
      code,
      errorTitle: "Service Temporarily Unavailable",
      errorMessage:
        "Unable to reach the ESPACIO property service right now. Please try again in a moment.",
    };
  }
}
