/**
 * The one-time token of an emailed link (#token=…). After "#" it is never sent
 * to a server; it is also removed from the address bar and history once read.
 */
export function takeLinkToken(): string | null {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token");

  if (token) {
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }

  return token;
}
