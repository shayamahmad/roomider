'use client';

import { useEffect, useMemo } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { createClient } from '@/lib/supabase/client';

// Grey double ticks: while I'm signed in anywhere in the app, messages my roommates send me are
// marked "delivered" as soon as they arrive (the blue "read" ticks come when I open the chat).
export default function RoommateDelivery({ onNew }: { onNew?: () => void }) {
  const { user } = useAuth();
  const me = user?.id;
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    if (!me) return;
    void supabase.rpc('mark_roommate_delivered', { p_connection: null });
    const channel = supabase
      .channel(`roommate-delivery-${me}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'roommate_messages' }, (payload) => {
        const row = payload.new as { connection_id: string; sender_id: string };
        if (row.sender_id === me) return;
        void supabase.rpc('mark_roommate_delivered', { p_connection: row.connection_id });
        onNew?.();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, me, onNew]);

  return null;
}
