/**
 * Browser hints for saving mobile data and for old phones. Only Chromium
 * browsers report the connection, which covers most Android phones here.
 */
interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

export function prefersLightData(): boolean {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (!connection) return false;
  return Boolean(connection.saveData) || ["slow-2g", "2g"].includes(connection.effectiveType ?? "");
}

/** MapLibre needs WebGL; some older or very cheap phones do not have it. */
export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
