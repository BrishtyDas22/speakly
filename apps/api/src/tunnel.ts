// A free Cloudflare quick tunnel gets a new address every time it starts. cloudflared reports it on its metrics port.
import { Logger } from "@nestjs/common";

async function address(metricsUrl: string): Promise<string | null> {
  try {
    const res = await fetch(`${metricsUrl}/quicktunnel`, { signal: AbortSignal.timeout(5_000) });
    const { hostname } = (await res.json()) as { hostname?: string };
    return res.ok && hostname ? `https://${hostname}` : null;
  } catch {
    return null;
  }
}

/**
 * With TUNNEL_METRICS_URL set, uses the tunnel's address as WEB_ORIGIN. Call it before the app is created.
 * Login and email links keep the address they started with, so a new one ends the process: Docker starts it again.
 */
export async function useTunnelAddress(onChange: () => void = () => process.exit(0)): Promise<void> {
  const metricsUrl = process.env.TUNNEL_METRICS_URL;
  if (!metricsUrl) return;
  const log = new Logger("Tunnel");

  let url = await address(metricsUrl);
  for (let tries = 1; !url && tries < 30; tries++) {
    await new Promise((done) => setTimeout(done, 2_000));
    url = await address(metricsUrl);
  }
  if (!url) throw new Error(`No tunnel address from ${metricsUrl}. Is the cloudflared service running?`);

  process.env.WEB_ORIGIN = url;
  log.log(`Public address: ${url}`);
  const check = async () => {
    const now = await address(metricsUrl);
    if (!now || now === url) return;
    log.warn(`The tunnel address changed to ${now}. Restarting.`);
    onChange();
  };
  setInterval(() => void check(), 30_000).unref();
}
