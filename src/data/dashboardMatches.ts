export type DashboardMatch = {
  id: string;
  name: string;
  age: number;
  role: string;
  city: string;
  score: number;
  tags: string[];
  photo?: string; // file in /public
};

export const dashboardMatches: DashboardMatch[] = [
  { id: '1', name: 'Ananya Chatterjee', age: 21, role: 'Working Professional', city: 'Lahore', score: 92, tags: ['Veg Only', 'Non-Smoker'], photo: '/matches/ananya.png' },
  { id: '2', name: 'Aarav Menon', age: 23, role: 'Student', city: 'Lahore', score: 89, tags: ['Clean & Tidy', 'Non-Smoker'], photo: '/matches/aarav.png' },
  { id: '3', name: 'Sara Khan', age: 22, role: 'Student', city: 'Karachi', score: 85, tags: ['Social', 'Budget Friendly'], photo: '/matches/sara.png' },
];
