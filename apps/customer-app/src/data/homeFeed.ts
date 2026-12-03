export interface HeroBannerSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetPath: string;
  image: string;
  gradient: string;
  badgeText: string;
}

export interface QuickProductItem {
  id: string;
  title: string;
  subtitle: string;
  unit: string;
  price: number;
  mrp: number;
  discountPercent: number;
  etaMins: number;
  categorySlug: string;
  badge: string;
  image: string;
  accentBg: string;
  rating: number;
}

export interface RestaurantItem {
  id: string;
  name: string;
  cuisines: string[];
  area: string;
  etaMins: number;
  rating: number;
  priceForOne: number;
  offerText?: string;
  pureVeg?: boolean;
  isFast?: boolean;
  featuredDish: string;
  featuredPrice: number;
  image: string;
  accentBg: string;
}

export interface EntertainmentEventItem {
  id: string;
  title: string;
  type: 'Movies' | 'Concerts' | 'Comedy' | 'Sports' | 'Workshops';
  format: string;
  language: string;
  venue: string;
  dateLabel: string;
  priceFrom: number;
  likesLabel: string;
  image: string;
  accentGradient: string;
  showtimes: string[];
}

export interface HomePreviewItem {
  id: string;
  title: string;
  subtitle: string;
  categorySlug: string;
  badge: string;
  price: number;
  priceLabel: string;
  rating?: number;
  locationLabel?: string;
  image: string;
  accentBg: string;
}

export interface BookingPreviewItem {
  id: string;
  code: string;
  title: string;
  category: string;
  vendor: string;
  scheduledFor: string;
  status: string;
  amount: number;
}

export const HERO_BANNERS: HeroBannerSlide[] = [
  {
    id: 'hero-grocery',
    eyebrow: 'Quick Commerce • 12–18 Mins Preview',
    title: 'Fresh Harvest & Daily Pantry Delivered Fast',
    subtitle:
      'Farm-fresh produce, dairy, artisan bakery, and household essentials with instant cart checkout.',
    ctaLabel: 'Shop Quick Basket',
    targetPath: '/categories/grocery',
    image: '/images/grocery-fresh.jpg',
    gradient: 'from-emerald-950/90 via-emerald-900/75 to-teal-800/50',
    badgeText: 'UP TO 30% OFF',
  },
  {
    id: 'hero-food',
    eyebrow: 'Food & Dining Discovery',
    title: 'Handcrafted Biryanis, Curries & Local Cloud Kitchens',
    subtitle:
      'Explore top-rated neighborhood kitchens, filter by fast delivery or pure veg, and order in seconds.',
    ctaLabel: 'Explore Dining',
    targetPath: '/categories/food',
    image: '/images/food-feast.jpg',
    gradient: 'from-rose-950/90 via-orange-950/75 to-amber-900/50',
    badgeText: 'FLAT ₹100 OFF • SUPERSTART',
  },
  {
    id: 'hero-events',
    eyebrow: 'Movies, Concerts & Live Arenas',
    title: 'Blockbuster Premieres & Weekend Music Fests',
    subtitle:
      'Browse curated shows, preview interactive theatre seat maps, and lock your weekend plans.',
    ctaLabel: 'Browse Shows',
    targetPath: '/categories/entertainment',
    image: '/images/event-stage.jpg',
    gradient: 'from-slate-950/95 via-indigo-950/80 to-fuchsia-950/55',
    badgeText: 'LIVE SEAT MAP',
  },
  {
    id: 'hero-lifestyle',
    eyebrow: 'Electronics, Fashion & Rentals',
    title: 'Everyday Tech & Home Upgrades in One Place',
    subtitle:
      'Shop audio gear, home essentials, or subscribe to flexible monthly furniture & appliance plans.',
    ctaLabel: 'Explore Marketplace',
    targetPath: '/categories/shopping',
    image: '/images/lifestyle-gear.jpg',
    gradient: 'from-slate-950/90 via-blue-950/75 to-indigo-900/50',
    badgeText: 'CURATED DROPS',
  },
];

export const QUICK_GROCERY_ITEMS: QuickProductItem[] = [
  {
    id: 'q-1',
    title: 'Farm Harvest Organic Veg Basket',
    subtitle: 'Tomatoes, spinach, avocados & seasonal greens',
    unit: '5 kg pack',
    price: 299,
    mrp: 399,
    discountPercent: 25,
    etaMins: 12,
    categorySlug: 'grocery',
    badge: 'Bestseller',
    image: '/images/grocery-fresh.jpg',
    accentBg: 'from-emerald-100 to-lime-50',
    rating: 4.8,
  },
  {
    id: 'q-2',
    title: 'A2 Gir Cow Fresh Glass Milk',
    subtitle: 'Farm-chilled morning batch, zero preservatives',
    unit: '1 Litre',
    price: 92,
    mrp: 105,
    discountPercent: 12,
    etaMins: 10,
    categorySlug: 'grocery',
    badge: 'Morning Fresh',
    image: '/images/grocery-fresh.jpg',
    accentBg: 'from-sky-100 to-cyan-50',
    rating: 4.9,
  },
  {
    id: 'q-3',
    title: 'Sourdough Country Loaf & Butter',
    subtitle: 'Stone-baked artisanal loaf + cultured butter',
    unit: '450 g',
    price: 185,
    mrp: 220,
    discountPercent: 16,
    etaMins: 14,
    categorySlug: 'grocery',
    badge: 'Bakery',
    image: '/images/grocery-fresh.jpg',
    accentBg: 'from-amber-100 to-orange-50',
    rating: 4.7,
  },
  {
    id: 'q-4',
    title: 'AeroPods ANC Wireless Earbuds',
    subtitle: '40h battery, dual-mic ENC & USB-C fast charge',
    unit: '1 Unit',
    price: 2499,
    mrp: 3499,
    discountPercent: 29,
    etaMins: 28,
    categorySlug: 'shopping',
    badge: 'Trending Tech',
    image: '/images/lifestyle-gear.jpg',
    accentBg: 'from-slate-200 to-indigo-50',
    rating: 4.6,
  },
  {
    id: 'q-5',
    title: 'Smart Chrono Fitness Watch',
    subtitle: 'AMOLED display, SpO2 & 7-day battery',
    unit: '1 Unit',
    price: 3299,
    mrp: 4499,
    discountPercent: 27,
    etaMins: 30,
    categorySlug: 'shopping',
    badge: '27% OFF',
    image: '/images/lifestyle-gear.jpg',
    accentBg: 'from-blue-100 to-slate-50',
    rating: 4.7,
  },
  {
    id: 'q-6',
    title: 'Cold-Pressed Groundnut Oil',
    subtitle: 'Unrefined wood-pressed culinary oil',
    unit: '1 Litre',
    price: 340,
    mrp: 390,
    discountPercent: 13,
    etaMins: 15,
    categorySlug: 'grocery',
    badge: 'Staple',
    image: '/images/grocery-fresh.jpg',
    accentBg: 'from-yellow-100 to-amber-50',
    rating: 4.8,
  },
];

export const RESTAURANT_DISCOVERY: RestaurantItem[] = [
  {
    id: 'rest-1',
    name: 'Nizam Heritage Kitchen',
    cuisines: ['Hyderabadi Biryani', 'Kebabs', 'North Indian'],
    area: 'Indiranagar 100ft Rd',
    etaMins: 24,
    rating: 4.8,
    priceForOne: 280,
    offerText: '20% OFF up to ₹100',
    isFast: true,
    featuredDish: 'Royal Dum Biryani Bowl',
    featuredPrice: 289,
    image: '/images/food-feast.jpg',
    accentBg: 'from-orange-100 to-rose-50',
  },
  {
    id: 'rest-2',
    name: 'Dakshin Spice & Filter Cafe',
    cuisines: ['South Indian', 'Ghee Roast', 'Filter Coffee'],
    area: '12th Main, HAL 2nd Stage',
    etaMins: 18,
    rating: 4.9,
    priceForOne: 180,
    offerText: 'Free Sweet on ₹249+',
    pureVeg: true,
    isFast: true,
    featuredDish: 'Ghee Podi Dosa & Filter Coffee',
    featuredPrice: 195,
    image: '/images/food-feast.jpg',
    accentBg: 'from-amber-100 to-yellow-50',
  },
  {
    id: 'rest-3',
    name: 'Millet Bowl Co-Kitchen',
    cuisines: ['Healthy Thalis', 'Salads', 'Homestyle'],
    area: 'Domlur Layout',
    etaMins: 22,
    rating: 4.6,
    priceForOne: 210,
    offerText: 'FLAT ₹60 OFF',
    pureVeg: true,
    isFast: true,
    featuredDish: 'Daily Balanced Millet Thali',
    featuredPrice: 215,
    image: '/images/food-feast.jpg',
    accentBg: 'from-emerald-100 to-teal-50',
  },
  {
    id: 'rest-4',
    name: 'Artisan Crust & Brew',
    cuisines: ['Wood-Fired Pizza', 'Pasta', 'Artisan Desserts'],
    area: 'Koramangala 4th Block',
    etaMins: 32,
    rating: 4.7,
    priceForOne: 360,
    offerText: '15% OFF on Combos',
    featuredDish: 'Burrata Margherita Sourdough',
    featuredPrice: 390,
    image: '/images/food-feast.jpg',
    accentBg: 'from-rose-100 to-orange-50',
  },
];

export const ENTERTAINMENT_SHOWS: EntertainmentEventItem[] = [
  {
    id: 'show-1',
    title: 'Horizon: Orbital Odyssey',
    type: 'Movies',
    format: 'IMAX • 2D / Dolby Atmos',
    language: 'English, Hindi',
    venue: 'Central Horizon Multiplex',
    dateLabel: 'Today & Weekend',
    priceFrom: 260,
    likesLabel: '94% Liked',
    image: '/images/event-stage.jpg',
    accentGradient: 'from-indigo-900 via-slate-900 to-blue-950',
    showtimes: ['10:30 AM', '01:45 PM', '06:30 PM', '09:45 PM'],
  },
  {
    id: 'show-2',
    title: 'Monsoon Indie Soundwave Fest',
    type: 'Concerts',
    format: 'Live Open-Air Arena',
    language: 'Multi-Artist Lineup',
    venue: 'Koramangala Cultural Grounds',
    dateLabel: 'Sat, 7:00 PM',
    priceFrom: 499,
    likesLabel: '4.2k Interested',
    image: '/images/event-stage.jpg',
    accentGradient: 'from-fuchsia-900 via-purple-900 to-indigo-950',
    showtimes: ['05:30 PM Gates', '07:00 PM Main Stage'],
  },
  {
    id: 'show-3',
    title: 'Late Night Stand-Up Collective',
    type: 'Comedy',
    format: 'Acoustic Club Seating',
    language: 'English / Hinglish',
    venue: 'MG Road Spotlight Lounge',
    dateLabel: 'Fri & Sat, 8:30 PM',
    priceFrom: 399,
    likesLabel: '96% Positive',
    image: '/images/event-stage.jpg',
    accentGradient: 'from-rose-900 via-slate-900 to-amber-950',
    showtimes: ['06:30 PM', '08:30 PM', '10:15 PM'],
  },
  {
    id: 'show-4',
    title: 'City Premier T20 Floodlight Clash',
    type: 'Sports',
    format: 'Stadium Stand Passes',
    language: 'Live Match',
    venue: 'Chinnaswamy Arena Gate 4',
    dateLabel: 'Sunday, 7:30 PM',
    priceFrom: 750,
    likesLabel: 'Selling Fast',
    image: '/images/event-stage.jpg',
    accentGradient: 'from-emerald-900 via-teal-950 to-slate-900',
    showtimes: ['06:00 PM Gates', '07:30 PM First Ball'],
  },
];

export const POPULAR_SERVICES: HomePreviewItem[] = [
  {
    id: 'pop-1',
    title: 'City Sedan & Auto Ride',
    subtitle: 'Instant urban fare preview • Pickup & drop',
    categorySlug: 'mobility',
    badge: 'Mobility',
    price: 149,
    priceLabel: 'Est. ₹149',
    rating: 4.8,
    image: '/images/lifestyle-gear.jpg',
    accentBg: 'from-blue-100 to-indigo-50',
  },
  {
    id: 'pop-2',
    title: 'Split AC Foam Jet Servicing',
    subtitle: 'KYC-verified technician • 60-min slot',
    categorySlug: 'home-services',
    badge: 'Home Services',
    price: 599,
    priceLabel: '₹599',
    rating: 4.9,
    image: '/images/lifestyle-gear.jpg',
    accentBg: 'from-teal-100 to-emerald-50',
  },
  {
    id: 'pop-3',
    title: 'Same-Day Express Parcel',
    subtitle: 'Doorstep pickup with multi-carrier comparison',
    categorySlug: 'courier',
    badge: 'Courier',
    price: 85,
    priceLabel: 'From ₹85',
    rating: 4.7,
    image: '/images/grocery-fresh.jpg',
    accentBg: 'from-sky-100 to-blue-50',
  },
  {
    id: 'pop-4',
    title: 'Video Doctor Consultation',
    subtitle: 'General physician • Verified clinic slot',
    categorySlug: 'healthcare',
    badge: 'Healthcare',
    price: 399,
    priceLabel: '₹399',
    rating: 4.8,
    image: '/images/grocery-fresh.jpg',
    accentBg: 'from-rose-100 to-pink-50',
  },
];

export const NEARBY_BUSINESSES: HomePreviewItem[] = [
  {
    id: 'biz-1',
    title: 'Indiranagar Fresh Mart',
    subtitle: 'Daily organic vegetables, dairy & staples',
    categorySlug: 'grocery',
    badge: 'Verified Vendor',
    price: 299,
    priceLabel: '1.1 km away',
    rating: 4.8,
    locationLabel: '100 Feet Road',
    image: '/images/grocery-fresh.jpg',
    accentBg: 'from-emerald-100 to-green-50',
  },
  {
    id: 'biz-2',
    title: 'Dakshin Spice & Filter Cafe',
    subtitle: 'South Indian dining, takeaway & tiffin plans',
    categorySlug: 'food',
    badge: 'Dining & Delivery',
    price: 195,
    priceLabel: '1.6 km away',
    rating: 4.9,
    locationLabel: '12th Main',
    image: '/images/food-feast.jpg',
    accentBg: 'from-orange-100 to-amber-50',
  },
  {
    id: 'biz-3',
    title: 'Apex Preventive Diagnostics',
    subtitle: 'Full body health panels & radiology appointments',
    categorySlug: 'healthcare',
    badge: 'Clinic Partner',
    price: 799,
    priceLabel: '2.3 km away',
    rating: 4.7,
    locationLabel: 'HAL 2nd Stage',
    image: '/images/lifestyle-gear.jpg',
    accentBg: 'from-rose-100 to-slate-50',
  },
];

export const SPECIAL_OFFERS = [
  {
    id: 'off-1',
    title: 'Flat ₹100 Off on First Cart Checkout',
    description: 'Apply promo code in the Blinkit-inspired cart drawer on orders ₹399+.',
    code: 'SUPERSTART',
    tag: 'Food & Grocery',
    gradient: 'from-emerald-600 via-teal-600 to-cyan-700',
  },
  {
    id: 'off-2',
    title: '20% Instant Preview Savings on Rentals & Home',
    description: 'Transparent monthly subscriptions & verified home service slots.',
    code: 'BLINK20',
    tag: 'SuperApp Privilege',
    gradient: 'from-orange-600 via-rose-600 to-fuchsia-700',
  },
];

export const RECOMMENDED_SERVICES: HomePreviewItem[] = [
  {
    id: 'rec-1',
    title: '2BHK House Shifting Estimate',
    subtitle: 'Multi-layer packing, loading & insured transit',
    categorySlug: 'packers-movers',
    badge: 'Movers',
    price: 4999,
    priceLabel: 'Est. ₹4,999',
    image: '/images/lifestyle-gear.jpg',
    accentBg: 'from-amber-100 to-orange-50',
  },
  {
    id: 'rec-2',
    title: 'Ergonomic Study Desk + Chair Rental',
    subtitle: 'Zero-deposit flexible 6-month subscription',
    categorySlug: 'rentals',
    badge: 'Rentals',
    price: 699,
    priceLabel: '₹699/mo',
    image: '/images/lifestyle-gear.jpg',
    accentBg: 'from-cyan-100 to-sky-50',
  },
  {
    id: 'rec-3',
    title: 'Zero-Brokerage Co-Living Suites',
    subtitle: 'Furnished rooms near Metro • Schedule owner visit',
    categorySlug: 'real-estate',
    badge: 'Real Estate',
    price: 11500,
    priceLabel: 'From ₹11,500/mo',
    image: '/images/lifestyle-gear.jpg',
    accentBg: 'from-indigo-100 to-slate-50',
  },
  {
    id: 'rec-4',
    title: 'Coorg Coffee Estate Weekend Stay',
    subtitle: 'Curated homestays & nature trail packages',
    categorySlug: 'travel',
    badge: 'Travel',
    price: 3800,
    priceLabel: '₹3,800/night',
    image: '/images/event-stage.jpg',
    accentBg: 'from-teal-100 to-emerald-50',
  },
];

export const SAMPLE_BOOKINGS: BookingPreviewItem[] = [
  {
    id: 'bk-101',
    code: 'SA-409218',
    title: 'Split AC Foam Jet Servicing',
    category: 'Home Services',
    vendor: 'CoolCare Verified Pros',
    scheduledFor: 'Tomorrow • 10:30 AM',
    status: 'Demo Scheduled',
    amount: 599,
  },
  {
    id: 'bk-102',
    code: 'SA-409105',
    title: 'Farm Harvest Organic Veg Basket',
    category: 'Grocery',
    vendor: 'Indiranagar Fresh Mart',
    scheduledFor: 'Express Slot Preview',
    status: 'Demo Preview',
    amount: 299,
  },
];
