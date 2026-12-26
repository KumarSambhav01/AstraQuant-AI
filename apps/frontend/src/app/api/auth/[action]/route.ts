import { handleAuthAction, isAuthAction } from "@/lib/server/auth-proxy";

/** Long enough for a sleeping free backend to wake up. */
export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;

  return isAuthAction(action) ? handleAuthAction(request, action) : new Response(null, { status: 404 });
}
