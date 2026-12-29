import { NextResponse } from 'next/server';
import { deleteTournament } from '@/lib/server/store';
import { requireAdmin } from '@/lib/auth/admin';

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin.authorized) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }
  const { id } = await params;
  const ok = await deleteTournament(id);
  if (!ok) {
    return NextResponse.json(
      { error: 'Tournament not found or could not be deleted' },
      { status: 404 }
    );
  }
  return NextResponse.json({ deleted: true });
}
