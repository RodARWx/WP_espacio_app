import net from "node:net";

/**
 * Checks whether an IPv4 address falls into loopback, RFC1918, link-local, or unspecified ranges.
 * @param {string} ip
 * @returns {boolean}
 */
function isBlockedIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true; // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  return false;
}

/**
 * Checks whether an IPv6 address is loopback, unspecified, link-local, unique-local, or mapped IPv4.
 * @param {string} ip
 * @returns {boolean}
 */
function isBlockedIpv6(ip) {
  const normalized = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) {
    return true;
  }
  if (normalized.startsWith("::ffff:")) {
    return isBlockedIpv4(normalized.slice(7));
  }
  return false;
}

/**
 * Returns true if the hostname is a local alias or blocked private/link-local IP address.
 * @param {string} hostname
 * @returns {boolean}
 */
export function isBlockedIpOrHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return true;
  }
  const ipVersion = net.isIP(host);
  if (ipVersion === 4) return isBlockedIpv4(host);
  if (ipVersion === 6) return isBlockedIpv6(host);
  return false;
}

/**
 * Validates an outbound URL against HTTPS-only, private-network blocking, and an explicit host allowlist.
 * @param {string} rawUrl
 * @param {string[]} allowedHosts
 * @returns {URL}
 */
export function validateOutboundUrl(rawUrl, allowedHosts) {
  if (!Array.isArray(allowedHosts) || allowedHosts.length === 0) {
    throw new Error("allowedHosts must be a non-empty array of permitted HTTPS hostnames");
  }
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:") {
    throw new Error(`Blocked non-HTTPS outbound protocol: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error("Blocked outbound URL containing embedded credentials");
  }
  if (isBlockedIpOrHost(parsed.hostname)) {
    throw new Error(`Blocked private, loopback, or link-local host: ${parsed.hostname}`);
  }
  const normalizedAllowlist = new Set(allowedHosts.map((h) => h.toLowerCase().trim()));
  if (!normalizedAllowlist.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Outbound host '${parsed.hostname}' is not in the explicit allowlist`);
  }
  return parsed;
}

/**
 * Performs an outbound HTTP request only after validating the target URL against the SSRF allowlist.
 * @param {string} rawUrl
 * @param {{ allowedHosts: string[], fetchFn?: typeof fetch } & RequestInit} options
 * @returns {Promise<Response>}
 */
export async function safeFetch(rawUrl, { allowedHosts, fetchFn = fetch, ...init }) {
  const safeUrl = validateOutboundUrl(rawUrl, allowedHosts);
  return fetchFn(safeUrl.toString(), {
    redirect: "error",
    ...init,
  });
}
