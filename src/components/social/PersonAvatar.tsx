/* eslint-disable @next/next/no-img-element */
import { cn } from '@/lib/utils';
import type { Person } from '@/types/social';

const SIZES = {
  sm: 'h-10 w-10 text-sm',
  md: 'h-12 w-12 text-base',
  lg: 'h-16 w-16 text-xl',
} as const;

export default function PersonAvatar({
  person,
  size = 'md',
  className,
}: {
  person: Pick<Person, 'name' | 'initials' | 'avatarUrl'>;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[#FDDDB9] to-[#FEEFDE] font-extrabold text-[#E9560A] ring-2 ring-white',
        SIZES[size],
        className
      )}
    >
      {person.avatarUrl ? (
        <img src={person.avatarUrl} alt={person.name} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden>{person.initials}</span>
      )}
    </div>
  );
}
