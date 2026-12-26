/**
 * Re-mounts on every navigation inside the app, so each page fades in
 * (200 ms, opacity/transform only, so nothing shifts; none with reduced motion).
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
