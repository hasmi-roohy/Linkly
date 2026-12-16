import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { NonRetriableError } from "inngest";

function publicIPv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && c === 0))) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 192 && b === 0 && c === 2) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}

/**
 * Restrict user-configured HTTP workflow destinations.
 * Production additionally requires an explicit allowlist of domain names.
 * Network-level egress firewall rules are still recommended in production.
 */
export async function validateOutboundUrl(input: string): Promise<string> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new NonRetriableError("HTTP Request: invalid URL");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new NonRetriableError("HTTP Request: only HTTP(S) URLs without embedded credentials are allowed");
  }
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new NonRetriableError("HTTP Request: HTTPS is required in production");
  }
  if (url.port && !["80", "443"].includes(url.port)) {
    throw new NonRetriableError("HTTP Request: non-standard ports are not allowed");
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new NonRetriableError("HTTP Request: internal network hosts are blocked");
  }

  if (process.env.NODE_ENV === "production") {
    const allowed = (process.env.HTTP_REQUEST_ALLOWED_HOSTS || "")
      .split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
    if (!allowed.includes(host)) {
      throw new NonRetriableError("HTTP Request: host is not on HTTP_REQUEST_ALLOWED_HOSTS");
    }
  }

  const type = isIP(host);
  if (type === 6) throw new NonRetriableError("HTTP Request: IPv6 destinations are not supported");
  if (type === 4) {
    if (!publicIPv4(host)) throw new NonRetriableError("HTTP Request: private or reserved IP addresses are blocked");
  } else {
    let addresses: { address: string; family: number }[];
    try {
      addresses = await lookup(host, { all: true });
    } catch {
      throw new NonRetriableError("HTTP Request: could not resolve host");
    }
    if (!addresses.length || addresses.some((entry) => entry.family !== 4 || !publicIPv4(entry.address))) {
      throw new NonRetriableError("HTTP Request: host resolves to a private, reserved, or unsupported address");
    }
  }
  return url.href;
}
