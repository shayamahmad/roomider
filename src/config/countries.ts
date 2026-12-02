import { CountryCode } from '@/types/roomider';

export interface LocalizedHabitField {
  key: string;
  label: string;
  description: string;
  options: string[];
  isDealbreaker?: boolean;
}

export interface CountryConfig {
  code: CountryCode;
  name: string;
  flag: string;
  currencySymbol: string;
  currencyCode: string;
  locale: string;
  defaultBillingPeriod: 'monthly' | 'weekly';
  supportsBillingToggle: boolean;
  rentTerm: string;
  depositLabel: string;
  depositUnit: 'months' | 'weeks';
  defaultDepositUnits: number;
  depositMin: number;
  depositMax: number;
  upfrontFormulaNote: string;
  roomTypes: string[];
  defaultCity: string;
  cities: Record<string, string[]>;
  budgetPresets: { min: number; max: number; step: number; defaultMin: number; defaultMax: number };
  localizedHabits: LocalizedHabitField[];
  verificationLabels: {
    govId: string;
    workOrEdu: string;
    linkedIn: string;
    localCheck: string;
  };
  legalNorm: {
    agreementTitle: string;
    standardTerm: string;
    noticePeriod: string;
    depositAuthorityNote: string;
    localClauses: string[];
  };
  tagline: string;
}

export const COUNTRY_CONFIGS: Record<CountryCode, CountryConfig> = {
  IN: {
    code: 'IN',
    name: 'India',
    flag: '🇮🇳',
    currencySymbol: '₹',
    currencyCode: 'INR',
    locale: 'en-IN',
    defaultBillingPeriod: 'monthly',
    supportsBillingToggle: false,
    rentTerm: 'Monthly Rent',
    depositLabel: 'Security Deposit',
    depositUnit: 'months',
    defaultDepositUnits: 3,
    depositMin: 1,
    depositMax: 10,
    upfrontFormulaNote: '1st month rent + Security Deposit (typically 2–6 months in metros)',
    roomTypes: ['1BHK', '2BHK', '3BHK', 'PG / Co-Living'],
    defaultCity: 'Bengaluru',
    cities: {
      Bengaluru: ['Indiranagar', 'Koramangala 4th Block', 'HSR Layout', 'Domlur', 'Bellandur'],
      Mumbai: ['Bandra West', 'Powai', 'Lower Parel', 'Andheri West'],
      'Delhi NCR': ['Hauz Khas', 'Cyber City (Gurugram)', 'Saket', 'Malviya Nagar'],
      Pune: ['Koregaon Park', 'Viman Nagar', 'Baner'],
      Hyderabad: ['Jubilee Hills', 'Gachibowli', 'Kondapur'],
    },
    budgetPresets: { min: 8000, max: 60000, step: 1000, defaultMin: 15000, defaultMax: 25000 },
    localizedHabits: [
      {
        key: 'diet',
        label: 'Diet & Kitchen Preference',
        description: 'Avoid kitchen friction before signing an 11-month lease',
        options: ['Veg Only', 'Eggetarian', 'Non-Veg Allowed'],
        isDealbreaker: true,
      },
      {
        key: 'kitchenRules',
        label: 'Utensil & Cooking Rule',
        description: 'Separate cookware vs shared kitchen setup',
        options: ['Separate Veg/Non-Veg Utensils', 'Shared Utensils OK', 'Cook Handles Everything'],
        isDealbreaker: true,
      },
      {
        key: 'domesticHelp',
        label: 'Cook & Maid Preference',
        description: 'How daily upkeep and meals are managed',
        options: ['Split Daily Cook + Maid', 'Maid Only (Cook Self)', 'Self-Clean Everything'],
      },
      {
        key: 'societyRules',
        label: 'Visitor & Society Norms',
        description: 'RWA / gated-society guest expectations',
        options: ['Chill / No Curfew', 'Gate App Approval Required', 'Quiet Weeknights Strict'],
      },
    ],
    verificationLabels: {
      govId: 'Aadhaar (DigiLocker)',
      workOrEdu: 'Corporate / College Email',
      linkedIn: 'LinkedIn Profile',
      localCheck: 'Ex-Flatmate Vouch',
    },
    legalNorm: {
      agreementTitle: '11-Month Flatmate & Leave-License Charter (India)',
      standardTerm: '11 Months (Standard Leave & License)',
      noticePeriod: '1 Calendar Month Notice',
      depositAuthorityNote:
        'Refundable security deposit held by Landlord; zero-deduction exit walkthrough checklist included.',
      localClauses: [
        'Cook, maid, and RO water purifier costs split equally on the 1st of every month via UPI/Splitwise.',
        'Kitchen dietary & separate utensil boundaries agreed upfront before moving in.',
        'Society MyGate / NoBrokerHood visitor norms respected with 4-hour flatmate heads-up for overnight guests.',
        'AC & geyser electricity spikes reconciled transparently from monthly BESCOM/MSEDCL/BSES bill.',
      ],
    },
    tagline: 'Built for 11-month leases, shared cooks & zero WhatsApp-call roulette.',
  },
  US: {
    code: 'US',
    name: 'United States',
    flag: '$',
    currencySymbol: '$',
    currencyCode: 'USD',
    locale: 'en-US',
    defaultBillingPeriod: 'monthly',
    supportsBillingToggle: false,
    rentTerm: 'Monthly Rent',
    depositLabel: 'Upfront Lease Cost (1st + Last + Deposit)',
    depositUnit: 'months',
    defaultDepositUnits: 2,
    depositMin: 1,
    depositMax: 3,
    upfrontFormulaNote: 'First month + Last month / Security deposit (varies by state cap)',
    roomTypes: ['Studio', '1-Bed', '2-Bed', 'Shared House'],
    defaultCity: 'New York',
    cities: {
      'New York': ['Williamsburg', 'East Village', 'Astoria', 'Upper West Side', 'Park Slope'],
      'San Francisco': ['Mission District', 'SoMa', 'Pacific Heights', 'Hayes Valley'],
      Austin: ['South Congress', 'East Austin', 'Downtown'],
      Chicago: ['West Loop', 'Lincoln Park', 'Wicker Park'],
    },
    budgetPresets: { min: 900, max: 4500, step: 100, defaultMin: 1400, defaultMax: 2400 },
    localizedHabits: [
      {
        key: 'creditTier',
        label: 'Credit Score Tier',
        description: 'Landlord qualification readiness for joint leases',
        options: ['720+ Prime Credit', '660–719 Good Credit', 'Using Guarantor / Co-Signer'],
        isDealbreaker: true,
      },
      {
        key: 'weed420',
        label: '420 Policy',
        description: 'Clarity on cannabis indoors vs outdoors',
        options: ['Strict Non-420', 'Balcony / Outdoors Only', '420-Friendly'],
        isDealbreaker: true,
      },
      {
        key: 'guarantor',
        label: 'Income / Guarantor Status',
        description: '40x monthly rent rule or institutional guarantor',
        options: ['Self-Qualifying (40x)', 'Personal Guarantor', 'Rhino / TheGuarantors'],
      },
      {
        key: 'thermostat',
        label: 'AC / Thermostat Preference',
        description: 'Avoid silent ConEd / PG&E thermostat wars',
        options: ['68–70°F (Cool)', '71–73°F (Balanced)', '74°F+ (Warm / Eco)'],
      },
    ],
    verificationLabels: {
      govId: 'State ID / Passport',
      workOrEdu: 'Work / .edu Email',
      linkedIn: 'LinkedIn Profile',
      localCheck: 'Soft Credit & Background Check',
    },
    legalNorm: {
      agreementTitle: 'Co-Tenant Roommate Charter (United States)',
      standardTerm: '12-Month Fixed Lease',
      noticePeriod: '30–60 Days Written Notice',
      depositAuthorityNote:
        'Security deposit protected under state escrow rules; joint & several lease liability shared equally.',
      localClauses: [
        'Each co-tenant contributes equal share of rent by the 1st via Zelle/Venmo to prevent late lease fees.',
        'Thermostat set within agreed comfort band (with night setback) to keep ConEd/PG&E bills predictable.',
        '420 & smoking boundaries strictly enforced per lease addendum and flatmate agreement.',
        'If one roommate exits early, they are responsible for finding a landlord-approved, credit-qualified subletter.',
      ],
    },
    tagline: 'Match credit readiness, thermostat peace & lease compatibility before signing.',
  },
  UK: {
    code: 'UK',
    name: 'United Kingdom',
    flag: '🇬🇧',
    currencySymbol: '£',
    currencyCode: 'GBP',
    locale: 'en-GB',
    defaultBillingPeriod: 'monthly',
    supportsBillingToggle: true,
    rentTerm: 'Rent (pcm / pw)',
    depositLabel: 'Capped 5-Week Deposit',
    depositUnit: 'weeks',
    defaultDepositUnits: 5,
    depositMin: 4,
    depositMax: 5,
    upfrontFormulaNote: 'Tenant Fees Act 2019 cap: maximum 5 weeks rent deposit + 1st month pcm',
    roomTypes: ['Flatshare', 'Ensuite', 'Studio', 'Terraced House'],
    defaultCity: 'London',
    cities: {
      London: ['Shoreditch', 'Clapham', 'Canary Wharf', 'Camden', 'Hackney'],
      Manchester: ['Ancoats', 'Didsbury', 'Northern Quarter'],
      Edinburgh: ['New Town', 'Leith', 'Stockbridge'],
    },
    budgetPresets: { min: 600, max: 2800, step: 50, defaultMin: 950, defaultMax: 1550 },
    localizedHabits: [
      {
        key: 'councilTax',
        label: 'Council Tax & Student Status',
        description: 'Crucial in the UK: mixing professionals & students changes Council Tax liability',
        options: [
          'Working Professional (Split Band)',
          'Full-Time Student (Exempt)',
          'Flexible / Open to Discuss',
        ],
        isDealbreaker: true,
      },
      {
        key: 'billsSplit',
        label: 'Bills Setup',
        description: 'Energy, water, broadband & TV licence',
        options: ['Bills Included', 'Split Equally Monthly', 'Smart Meter Fair Split'],
      },
      {
        key: 'epcRating',
        label: 'EPC & Heating Preference',
        description: 'Winter heating efficiency & damp-free comfort',
        options: ['EPC A–C Priority', 'EPC D+ Acceptable', 'No Preference'],
      },
    ],
    verificationLabels: {
      govId: 'Passport / BRP',
      workOrEdu: 'Work / .ac.uk Email',
      linkedIn: 'LinkedIn Profile',
      localCheck: 'Right-to-Rent Share Code',
    },
    legalNorm: {
      agreementTitle: 'Assured Shorthold Flatshare Charter (UK)',
      standardTerm: '12 Months (6-Month Break Clause)',
      noticePeriod: '1 Month Notice (Post Break Clause)',
      depositAuthorityNote:
        'Deposit strictly capped at 5 weeks rent and protected within 30 days via DPS, MyDeposits, or TDS.',
      localClauses: [
        'Council Tax band liability confirmed upfront; full-time student exemption status disclosed prior to referencing.',
        'Gas, electricity, Thames Water, and fibre broadband settled via direct debit on the 1st of each month.',
        'Weekly kitchen & bathroom rota observed; heating timer agreed for winter months.',
        'Right-to-Rent and landlord referencing documents prepared before holding deposit payment.',
      ],
    },
    tagline: 'Council Tax clarity, 5-week deposit protection & Right-to-Rent verified.',
  },
  AU: {
    code: 'AU',
    name: 'Australia',
    flag: '🇦🇺',
    currencySymbol: 'A$',
    currencyCode: 'AUD',
    locale: 'en-AU',
    defaultBillingPeriod: 'weekly',
    supportsBillingToggle: true,
    rentTerm: 'Weekly Rent (p/w)',
    depositLabel: '4-Week Rental Bond',
    depositUnit: 'weeks',
    defaultDepositUnits: 4,
    depositMin: 2,
    depositMax: 4,
    upfrontFormulaNote: 'Standard 4-week Bond lodged with Fair Trading / RTBA + 2 weeks rent advance',
    roomTypes: ['Sharehouse', 'Granny Flat', 'Apartment', 'Townhouse'],
    defaultCity: 'Sydney',
    cities: {
      Sydney: ['Surry Hills', 'Newtown', 'Bondi Junction', 'Pyrmont', 'Marrickville'],
      Melbourne: ['Fitzroy', 'South Yarra', 'Carlton', 'Brunswick'],
      Brisbane: ['New Farm', 'West End', 'Paddington'],
    },
    budgetPresets: { min: 220, max: 900, step: 20, defaultMin: 320, defaultMax: 520 },
    localizedHabits: [
      {
        key: 'airConUsage',
        label: 'Air-Con Usage',
        description: 'Summer cooling expectations vs power bill',
        options: ['Ceiling Fans & Eco AC', 'Hot Nights Only', 'Generous Split-System AC'],
      },
      {
        key: 'parking',
        label: 'Parking / Garage Need',
        description: 'Off-street bay, council permit, or car-free',
        options: ['Need Off-Street Garage', 'Street Permit OK', 'No Car / Public Transit'],
        isDealbreaker: true,
      },
      {
        key: 'strataPets',
        label: 'Strata & Pet Approval',
        description: 'Body corporate pet rules',
        options: ['Strata Pet Approved', 'No Pets Preferred', 'Open to Cats/Dogs'],
      },
    ],
    verificationLabels: {
      govId: 'Driver Licence / Passport',
      workOrEdu: 'Work / .edu.au Email',
      linkedIn: 'LinkedIn Profile',
      localCheck: 'Rental Ledger & 100-Pt ID',
    },
    legalNorm: {
      agreementTitle: 'Co-Tenancy Sharehouse Charter (Australia)',
      standardTerm: '6 or 12 Months Residential Tenancy',
      noticePeriod: '14–28 Days Notice (State Dependent)',
      depositAuthorityNote:
        '4-week Rental Bond lodged directly with NSW Fair Trading / Victorian RTBA / RTA QLD.',
      localClauses: [
        'Weekly rent paid automatically every Thursday/Monday into the shared house account.',
        'Garage space / off-street parking allocation reflected fairly in weekly room rent split.',
        'Air-conditioning & electricity bills split equally every quarter upon AGL/Origin invoice.',
        'Strata by-laws for noise, balcony BBQs, and bin nights followed by all co-tenants.',
      ],
    },
    tagline: 'Weekly rent, 4-week Bond math & sharehouse vibe checks sorted.',
  },
  GLOBAL: {
    code: 'GLOBAL',
    name: 'Global',
    flag: '🌍',
    currencySymbol: '$',
    currencyCode: 'USD',
    locale: 'en-US',
    defaultBillingPeriod: 'monthly',
    supportsBillingToggle: true,
    rentTerm: 'Rent',
    depositLabel: 'Security Deposit',
    depositUnit: 'months',
    defaultDepositUnits: 2,
    depositMin: 1,
    depositMax: 3,
    upfrontFormulaNote: '1st period rent + adaptable security deposit based on local lease',
    roomTypes: ['Private Room', 'Ensuite', '2-Bed Split', 'Studio Share'],
    defaultCity: 'Berlin',
    cities: {
      Berlin: ['Kreuzberg', 'Prenzlauer Berg', 'Mitte'],
      Dubai: ['Dubai Marina', 'Downtown Dubai', 'JLT'],
      Singapore: ['Tiong Bahru', 'River Valley', 'Katong'],
      Toronto: ['Queen West', 'Liberty Village', 'Yorkville'],
    },
    budgetPresets: { min: 500, max: 3500, step: 50, defaultMin: 900, defaultMax: 1600 },
    localizedHabits: [
      {
        key: 'language',
        label: 'Household Language',
        description: 'Primary language spoken in common areas',
        options: ['English', 'Bilingual / Multilingual', 'Local + English'],
      },
      {
        key: 'stayLength',
        label: 'Target Stay Duration',
        description: 'Short-term exchange vs long-term lease',
        options: ['12+ Months Long Term', '6–11 Months', '3–6 Months Flexible'],
        isDealbreaker: true,
      },
    ],
    verificationLabels: {
      govId: 'Passport / National ID',
      workOrEdu: 'Work / University Email',
      linkedIn: 'LinkedIn Profile',
      localCheck: 'Verified Reference',
    },
    legalNorm: {
      agreementTitle: 'Universal Co-Living & Flatmate Charter',
      standardTerm: 'Flexible / 6–12 Months',
      noticePeriod: '30 Days Written Notice',
      depositAuthorityNote:
        'Written receipt and move-in condition photo log shared with all co-tenants.',
      localClauses: [
        'Rent and utilities split transparently on the agreed billing cycle.',
        'Quiet hours, cleaning rotation, and guest policies respected across timezones/WFH schedules.',
        'Written inventory & condition photos captured on move-in day to protect security deposits.',
      ],
    },
    tagline: 'Adaptable flatmate compatibility anywhere in the world.',
  },
};

export const COUNTRY_LIST: CountryConfig[] = [
  COUNTRY_CONFIGS.IN,
  COUNTRY_CONFIGS.US,
  COUNTRY_CONFIGS.UK,
  COUNTRY_CONFIGS.AU,
  COUNTRY_CONFIGS.GLOBAL,
];

export function formatMoney(amount: number, config: CountryConfig): string {
  return `${config.currencySymbol}${Math.round(amount).toLocaleString(config.locale)}`;
}

export function convertPeriodAmount(
  amount: number,
  fromPeriod: 'monthly' | 'weekly',
  toPeriod: 'monthly' | 'weekly'
): number {
  if (fromPeriod === toPeriod) return amount;
  if (fromPeriod === 'monthly' && toPeriod === 'weekly') {
    return Math.round((amount * 12) / 52);
  }
  return Math.round((amount * 52) / 12);
}
