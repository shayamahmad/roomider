/* eslint-disable @next/next/no-img-element */
import {
  BadgeCheck,
  Briefcase,
  Flame,
  Home,
  Linkedin,
  Mail,
  MapPin,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { COUNTRY_CONFIGS, formatMoney } from '@/config/countries';
import { cn, INTENT_LABELS } from '@/lib/utils';
import type { Person } from '@/types/social';

/**
 * Full profile card: photo, score, trust badges, budget, lifestyle, prompts and match reasons.
 * `wide` puts the photo beside the details on large screens instead of above them.
 */
export default function PersonCard({
  person,
  footer,
  wide = false,
}: {
  person: Person;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const config = COUNTRY_CONFIGS[person.countryCode];
  const badges = [
    person.badges.govId && { icon: ShieldCheck, label: 'ID verified' },
    person.badges.workEmail && { icon: Mail, label: 'Work email' },
    person.badges.linkedIn && { icon: Linkedin, label: 'LinkedIn' },
    person.badges.localCheck && {
      icon: BadgeCheck,
      label: config.verificationLabels.localCheck,
    },
  ].filter(Boolean) as { icon: typeof ShieldCheck; label: string }[];

  return (
    <article
      className={cn(
        'overflow-hidden rounded-2xl bg-[#FDFAF5] shadow-sm ring-1 ring-[#EFE4D6]',
        wide && 'lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]',
      )}
    >
      <div
        className={cn(
          'relative h-64 bg-gradient-to-br from-[#FDDDB9] to-[#FEEFDE] sm:h-72',
          wide && 'sm:h-80 lg:h-auto lg:min-h-[30rem]',
        )}
      >
        {person.avatarUrl ? (
          <img src={person.avatarUrl} alt={person.name} className="h-full w-full object-cover object-top" />
        ) : (
          <div className="grid h-full place-items-center text-6xl font-extrabold text-[#E9560A]/70">
            {person.initials}
          </div>
        )}
        {person.score !== null && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FDF5E9] px-3 py-1 text-sm font-bold text-[#E9560A] shadow-sm">
            <Flame size={14} /> {person.score}% · {person.verdict}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-4 text-white">
          <h2 className="text-2xl font-extrabold">
            {person.name}
            {person.age ? <span className="font-semibold">, {person.age}</span> : null}
          </h2>
          <p className="flex items-center gap-1 text-sm font-medium">
            <MapPin size={14} /> {person.city}
            {person.neighborhoods.length ? ` · ${person.neighborhoods.slice(0, 2).join(', ')}` : ''}
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        <div className={cn('flex-1 space-y-4 p-5', wide && 'lg:p-6')}>
          {(person.occupation || person.companyOrSchool) && (
            <p className="flex items-center gap-2 text-sm font-semibold text-[#111111]">
              <Briefcase size={15} className="text-[#E9560A]" />
              {[person.occupation, person.companyOrSchool].filter(Boolean).join(' at ')}
            </p>
          )}

          {badges.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {badges.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200"
                >
                  <Icon size={12} /> {label}
                </span>
              ))}
            </div>
          )}

          {person.bio && <p className="text-sm leading-relaxed text-[#4A433D]">{person.bio}</p>}

          <div className="grid gap-2 rounded-xl bg-white p-3 text-sm ring-1 ring-[#F3E8DC] sm:grid-cols-2">
            <p className="flex items-center gap-2 text-[#4A433D]">
              <Home size={14} className="text-[#E9560A]" /> {INTENT_LABELS[person.intent]}
            </p>
            <p className="text-[#4A433D]">
              <span className="font-semibold text-[#111111]">Budget:</span> {formatMoney(person.budgetMin, config)}–
              {formatMoney(person.budgetMax, config)}
            </p>
            {person.preferredRoom && (
              <p className="text-[#4A433D]">
                <span className="font-semibold text-[#111111]">Looking for:</span> {person.preferredRoom}
              </p>
            )}
            {person.moveInTimeline && (
              <p className="text-[#4A433D]">
                <span className="font-semibold text-[#111111]">Move-in:</span> {person.moveInTimeline}
              </p>
            )}
          </div>

          {(person.greenFlags.length > 0 || person.redFlags.length > 0) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {person.greenFlags.length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-emerald-700">
                    <ThumbsUp size={12} /> You click on
                  </p>
                  <ul className="space-y-1 text-sm text-[#4A433D]">
                    {person.greenFlags.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                </div>
              )}
              {person.redFlags.length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-amber-700">
                    <ThumbsDown size={12} /> Talk about
                  </p>
                  <ul className="space-y-1 text-sm text-[#4A433D]">
                    {person.redFlags.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {person.lifestyle.map((l) => (
              <span key={l.label} className="rounded-md bg-[#EEEAE7] px-2 py-1 text-xs font-medium text-[#57534E]">
                <span className="font-bold">{l.label}:</span> {l.value}
              </span>
            ))}
          </div>

          {person.prompts.length > 0 && (
            <div className={cn('grid gap-3', wide && 'xl:grid-cols-2')}>
              {person.prompts.map((p) => (
                <div key={p.question} className="rounded-xl bg-white p-3 ring-1 ring-[#F3E8DC]">
                  <p className="text-xs font-bold text-[#E9560A]">{p.question}</p>
                  <p className="mt-1 text-sm font-medium text-[#111111]">{p.answer}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {footer && <div className="border-t border-[#F3E8DC] p-4">{footer}</div>}
      </div>
    </article>
  );
}
