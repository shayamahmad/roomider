import { redirect } from 'next/navigation';

// The wizard now lives inside /profile.
export default function OnboardingPage() {
  redirect('/profile');
}
