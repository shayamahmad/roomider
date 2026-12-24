/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { Flame, MapPin } from 'lucide-react';
import type { Person } from '@/types/social';

export default function MatchCard({
  person,
  saved,
  busy,
  onShortlist,
}: {
  person: Person;
  saved?: boolean;
  busy?: boolean;
  onShortlist?: () => void;
}) {
  return (
    <article className="overflow-hidden rounded-2xl bg-[#FDFAF5] shadow-sm ring-1 ring-[#EFE4D6]">
      <div className="relative h-44 bg-gradient-to-br from-[#FDDDB9] to-[#FEEFDE]">
        {person.avatarUrl ? (
          <img src={person.avatarUrl} alt={person.name} className="h-full w-full object-cover object-top" />
        ) : (
          <div className="grid h-full place-items-center text-4xl font-extrabold text-[#E9560A]/70">
            {person.initials}
          </div>
        )}
        {person.score !== null && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FDF5E9] px-2.5 py-1 text-xs font-bold text-[#E9560A] shadow-sm">
            <Flame size={13} /> {person.score}%
          </span>
        )}
      </div>

      <div className="p-4">
        <h3 className="font-bold text-[#111111]">{person.name}</h3>
        <p className="text-sm text-[#4A433D]">
          {[person.age, person.occupation].filter(Boolean).join(' • ') || '—'}
        </p>
        <p className="mt-1 flex items-center gap-1 text-sm text-[#4A433D]">
          <MapPin size={14} className="text-[#E9560A]" /> {person.city}
        </p>

        <div className="mt-3 flex min-h-7 flex-wrap gap-2">
          {person.tags.map((t) => (
            <span key={t} className="rounded-md bg-[#EEEAE7] px-2 py-1 text-xs font-medium text-[#57534E]">
              {t}
            </span>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link
            href={`/people/${person.userId}`}
            className="rounded-lg border border-[#E2D9CE] bg-white py-2 text-center text-sm font-semibold text-[#111111] transition hover:bg-[#FDF8F2]"
          >
            View Profile
          </Link>
          <button
            type="button"
            onClick={onShortlist}
            disabled={saved || busy}
            className="rounded-lg bg-[#FEEFDE] py-2 text-sm font-semibold text-[#E9560A] transition hover:bg-[#FDE3CA] disabled:opacity-60"
          >
            {saved ? 'Shortlisted' : 'Shortlist'}
          </button>
        </div>
      </div>
    </article>
  );
}
