// Only use the configured HTTPS origin. Never trust request Host headers or
// all ngrok tenants, and never send credentials or URL parameters to the UI.
export function tunnelOrigin(value?: string): string | undefined {
  if (!value?.trim()) return;
  try {
    const url = new URL(value.trim());
    if (
      url.protocol === "https:" &&
      !url.username && !url.password &&
      url.pathname === "/" && !url.search && !url.hash &&
      !url.hostname.includes("*")
    ) return url.origin;
  } catch {
    // Invalid tunnel settings should not prevent local sign-in.
  }
}

export function developmentTunnel(mode: string, value?: string) {
  return mode === "development" ? tunnelOrigin(value) : undefined;
}
