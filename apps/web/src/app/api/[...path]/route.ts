import type { NextRequest } from 'next/server';
import { relay } from '../../../lib/gateway';

export const runtime = 'nodejs';

async function handle(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return relay(req, path);
}

export { handle as GET, handle as POST };
