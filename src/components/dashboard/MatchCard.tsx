import { Flame, MapPin } from 'lucide-react';
import type { DashboardMatch } from '@/data/dashboardMatches';

export default function MatchCard({ match }: { match: DashboardMatch }) {
  const initials = match.name.split(' ').map((n) => n[0]).join('');

  return (
    <article className="overflow-hidden rounded-2xl bg-[#FDFAF5] shadow-sm ring-1 ring-[#EFE4D6]">
      <div className="relative h-44 bg-gradient-to-br from-[#FDDDB9] to-[#FEEFDE]">
        {match.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={match.photo} alt={match.name} className="h-full w-full object-cover object-top" />
        ) : (
          <div className="grid h-full place-items-center text-4xl font-extrabold text-[#E9560A]/70">{initials}</div>
        )}
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FDF5E9] px-2.5 py-1 text-xs font-bold text-[#E9560A] shadow-sm">
          <Flame size={13} /> {match.score}%
        </span>
      </div>

      <div className="p-4">
        <h3 className="font-bold text-[#111111]">{match.name}</h3>
        <p className="text-sm text-[#4A433D]">
          {match.age} • {match.role}
        </p>
        <p className="mt-1 flex items-center gap-1 text-sm text-[#4A433D]">
          <MapPin size={14} className="text-[#E9560A]" /> {match.city}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {match.tags.map((t) => (
            <span key={t} className="rounded-md bg-[#EEEAE7] px-2 py-1 text-xs font-medium text-[#57534E]">
              {t}
            </span>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="rounded-lg border border-[#E2D9CE] bg-white py-2 text-sm font-semibold text-[#111111] transition hover:bg-[#FDF8F2]">
            View Profile
          </button>
          <button className="rounded-lg bg-[#FEEFDE] py-2 text-sm font-semibold text-[#E9560A] transition hover:bg-[#FDE3CA]">
            Shortlist
          </button>
        </div>
      </div>
    </article>
  );
}
