'use client';

import { PhoneIncoming, PhoneMissed, PhoneOutgoing, Video, VideoOff } from 'lucide-react';
import { callDuration } from '@/lib/calls';
import { clockTime } from '@/lib/time';
import { cn } from '@/lib/utils';

/** A row of the calls table, as chats read it for their history. */
export type CallLog = {
  id: string;
  caller_id: string;
  status: string;
  created_at: string;
  answered_at: string | null;
  ended_at: string | null;
  /** 'voice' or 'video' (older rows: voice) */
  kind?: string;
};

/** One call in the chat history: "Voice call · 3:12", "Missed voice call", … */
export default function CallLine({
  c,
  me,
  name,
  onCallBack,
  busy,
  look = 'match',
}: {
  c: CallLog;
  me: string;
  name: string;
  /** Call back; for video calls it receives true. */
  onCallBack: (video: boolean) => void;
  busy: boolean;
  /** 'match' = Roomider pill; 'whatsapp' = the roommate chat's style */
  look?: 'match' | 'whatsapp';
}) {
  const outgoing = c.caller_id === me;
  const talked = c.answered_at && c.ended_at ? new Date(c.ended_at).getTime() - new Date(c.answered_at).getTime() : 0;
  const missed = !c.answered_at && ['missed', 'cancelled', 'declined', 'busy', 'failed'].includes(c.status);

  const video = c.kind === 'video';
  const label = video ? 'Video call' : 'Voice call';
  const text =
    c.status === 'ringing'
      ? outgoing
        ? 'Calling…'
        : `${name} is calling…`
      : c.status === 'accepted'
        ? 'Call in progress'
        : c.answered_at
          ? `${label} · ${callDuration(talked)}`
          : c.status === 'declined'
            ? outgoing
              ? `${name} declined your call`
              : 'You declined a call'
            : c.status === 'busy'
              ? `${name} was on another call`
              : c.status === 'failed'
                ? 'Call didn’t connect'
                : outgoing
                  ? 'No answer'
                  : `Missed ${label.toLowerCase()}`;

  const Icon = video
    ? missed && !outgoing
      ? VideoOff
      : Video
    : missed && !outgoing
      ? PhoneMissed
      : outgoing
        ? PhoneOutgoing
        : PhoneIncoming;

  return (
    <div className="my-2 flex justify-center">
      <div
        className={cn(
          'flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1',
          look === 'whatsapp' && 'rounded-lg font-medium shadow-sm ring-0',
          missed && !outgoing
            ? 'bg-rose-50 text-rose-700 ring-rose-100'
            : look === 'whatsapp'
              ? 'bg-white text-[#111B21]'
              : 'bg-white text-[#4A433D] ring-[#F3E8DC]',
        )}
      >
        <Icon size={14} />
        <span>{text}</span>
        <span className="font-normal text-[#A8A29E]">{clockTime(c.created_at)}</span>
        {missed && !outgoing && (
          <button
            type="button"
            onClick={() => onCallBack(video)}
            disabled={busy}
            className="ml-1 font-bold text-emerald-700 hover:underline disabled:opacity-40"
          >
            Call back
          </button>
        )}
      </div>
    </div>
  );
}
