import { NextRequest, NextResponse } from 'next/server';
import { COUNTRY_CONFIGS } from '@/config/countries';
import { SEED_CANDIDATES } from '@/data/seedProfiles';
import { calculateCompatibility } from '@/lib/compatibility';
import { CountryCode, RoommateProfile } from '@/types/roomider';

export async function GET(req: NextRequest) {
  const country = (req.nextUrl.searchParams.get('country') ?? 'IN') as CountryCode;
  const config = COUNTRY_CONFIGS[country] ?? COUNTRY_CONFIGS.IN;
  const candidates = SEED_CANDIDATES.filter((c) => c.countryCode === config.code);

  return NextResponse.json({
    country: config.code,
    currency: config.currencyCode,
    candidateCount: candidates.length,
    config,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      userProfile: RoommateProfile;
      candidateId: string;
    };
    const candidate = SEED_CANDIDATES.find((c) => c.id === body.candidateId);
    if (!candidate || !body.userProfile) {
      return NextResponse.json(
        { error: 'Invalid userProfile or candidateId' },
        { status: 400 }
      );
    }

    const breakdown = calculateCompatibility(body.userProfile, candidate);
    return NextResponse.json({ candidateId: candidate.id, breakdown });
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
}
