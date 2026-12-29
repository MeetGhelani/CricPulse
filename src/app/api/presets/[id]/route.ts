import { NextResponse } from 'next/server';
import { deletePreset, updatePreset } from '@/lib/server/store';
import { requireAdmin } from '@/lib/auth/admin';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  const { id } = await params;
  const body = await req.json();
  const updated = await updatePreset(id, body);
  if (!updated) {
    return NextResponse.json({ error: 'Preset not found' }, { status: 404 });
  }
  return NextResponse.json({ preset: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  const { id } = await params;
  const ok = await deletePreset(id);
  if (!ok) {
    return NextResponse.json({ error: 'Cannot delete default or missing preset' }, { status: 400 });
  }
  return NextResponse.json({ deleted: true });
}
