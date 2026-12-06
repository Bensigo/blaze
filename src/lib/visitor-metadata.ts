import { isIP } from "node:net";
import { getContext } from "@netlify/functions";

// Netlify supplies this request-scoped context to functions, including framework
// handlers. Unlike incoming headers, it is not supplied by the visitor.
export function visitorMetadata(request: Request): { ip: string; country: string } {
  if (process.env.VERCEL) {
    return {
      ip: (request.headers.get("x-forwarded-for") || "unknown").split(",")[0],
      country: (request.headers.get("x-vercel-ip-country") || "Unknown").slice(0, 3),
    };
  }
  // SITE_ID is a Netlify-reserved runtime variable. Local/mock contexts are
  // intentionally excluded; a real request-scoped context is still required.
  if (process.env.NODE_ENV !== "production" || !process.env.SITE_ID)
    return { ip: "unknown", country: "Unknown" };
  try {
    const context = getContext();
    const ip = typeof context.ip === "string" && isIP(context.ip) ? context.ip : "unknown";
    return { ip, country: countryCode(context.geo?.country?.code) ?? edgeCountry(request) };
  } catch {
    return { ip: "unknown", country: edgeCountry(request) };
  }
}

const countryCode = (code: unknown) => (typeof code === "string" && /^[A-Z]{2}$/.test(code) ? code : null);

// Netlify's edge sets x-nf-geo on every request and overwrites any value the visitor sends
// (checked on a draft deploy, 2026-12-06). A build that loses the function context still reports countries.
function edgeCountry(request: Request): string {
  const raw = request.headers.get("x-nf-geo");
  if (!raw) return "Unknown";
  try {
    return countryCode(JSON.parse(Buffer.from(raw, "base64").toString("utf8"))?.country?.code) ?? "Unknown";
  } catch {
    return "Unknown";
  }
}
