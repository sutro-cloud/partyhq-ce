/** The characters the Wi-Fi QR format reserves; each is escaped with a backslash. */
const escape = (value: string) => value.replace(/[\\;,:"]/g, (char) => `\\${char}`);

/**
 * The text of a QR code that joins a Wi-Fi network when a phone's camera scans it (the `WIFI:` format both iOS and
 * Android read). No password means an open network.
 */
export function wifiQrText(name: string, password: string): string {
  return password ? `WIFI:T:WPA;S:${escape(name)};P:${escape(password)};;` : `WIFI:T:nopass;S:${escape(name)};;`;
}
