import { NextResponse } from 'next/server';
import { createVenue, listVenues } from '@/lib/server/store';

export async function GET() {
  const venues = await listVenues();
  return NextResponse.json({ venues });
}

export async function POST(req: Request) {
  const body = await req.json();
  if (!body.name) {
    return NextResponse.json({ error: 'Venue name is required' }, { status: 400 });
  }
  const venue = await createVenue({
    name: String(body.name).trim(),
    city: body.city,
    country: body.country,
    surfaceType: body.surfaceType || 'Turf',
    notes: body.notes,
  });
  return NextResponse.json({ venue }, { status: 201 });
}
