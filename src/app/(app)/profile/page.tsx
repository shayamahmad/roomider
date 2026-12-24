import ProfileFlow from '@/components/profile/ProfileFlow';
import { requireUser } from '@/lib/supabase/session';

export default async function ProfilePage() {
  await requireUser('/profile');
  return <ProfileFlow />;
}
