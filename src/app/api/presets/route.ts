import { NextResponse } from 'next/server';
import { createPreset, listPresets } from '@/lib/server/store';
import { matchConfigSchema } from '@/lib/validation/schemas';
import { requireAdmin } from '@/lib/auth/admin';

export async function GET() {
  const presets = await listPresets();
  return NextResponse.json({ presets });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  try {
    const body = await req.json();
    const config = matchConfigSchema.parse(body.config);
    const preset = await createPreset({
      name: String(body.name || 'Custom Preset').trim(),
      category: String(body.category || 'custom'),
      description: String(body.description || ''),
      config,
    });
    return NextResponse.json({ preset }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid preset payload' },
      { status: 400 }
    );
  }
}
