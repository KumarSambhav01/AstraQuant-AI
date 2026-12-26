import { cn } from "@/lib/utils";

export type OrbState = "idle" | "listening" | "thinking" | "speaking" | "waiting";

/**
 * The assistant's glowing orb (CSS only). Idle = soft glow; listening =
 * breathing rings; thinking = a slow turning sheen; speaking = pulsing core;
 * waiting = hands-free, listening for the name (faint). Reduced motion keeps
 * the colours and drops the movement.
 */
export function AssistantOrb({ state, className }: { state: OrbState; className?: string }) {
  return (
    <span aria-hidden data-state={state} className={cn("assistant-orb", className)}>
      <span className="assistant-orb-ring" />
      <span className="assistant-orb-core" />
    </span>
  );
}
