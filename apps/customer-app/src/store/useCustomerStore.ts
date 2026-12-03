import { create } from 'zustand';
import { SUPPORTED_LOCATIONS } from '@superapp/config';
import type { UserSummary } from '@superapp/types';
import { generateTempRef } from '@superapp/utils';
import { SAMPLE_BOOKINGS, type BookingPreviewItem } from '@/data/homeFeed';

export interface NotificationPreview {
  id: string;
  title: string;
  body: string;
  timeAgo: string;
  read: boolean;
  category?: 'Orders' | 'System' | 'Safety';
}

export interface CartItem {
  id: string;
  productId?: string;
  vendorId?: string;
  vendorName?: string;
  stock?: number;
  title: string;
  subtitle: string;
  price: number;
  mrp?: number;
  unit: string;
  categorySlug: string;
  image: string;
  quantity: number;
}

export interface ExpenseEntry {
  id: string;
  title: string;
  category: 'Food' | 'Grocery' | 'Mobility' | 'Bills' | 'Healthcare' | 'Other';
  amount: number;
  dateLabel: string;
}

export interface TodoEntry {
  id: string;
  text: string;
  tag: 'Daily' | 'Shopping' | 'Bills' | 'Health';
  completed: boolean;
}

export interface SavedAddressItem {
  id: string;
  label: string;
  line1: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface CustomerPreferences {
  pushNotifications: boolean;
  emailDigests: boolean;
  smsAlerts: boolean;
  expressAutoApplyCoupons: boolean;
}

interface CustomerState {
  currentUser: UserSummary | null;
  authChecked: boolean;
  sessionExpiredMessage: string | null;
  selectedLocation: (typeof SUPPORTED_LOCATIONS)[number];
  searchQuery: string;
  aiOpen: boolean;
  cartOpen: boolean;
  cart: CartItem[];
  bookings: BookingPreviewItem[];
  favoriteIds: string[];
  notifications: NotificationPreview[];
  expenses: ExpenseEntry[];
  todos: TodoEntry[];
  addresses: SavedAddressItem[];
  likedPostIds: string[];
  recentSearches: string[];
  preferences: CustomerPreferences;
  setCurrentUser: (user: UserSummary | null) => void;
  setAuthChecked: (checked: boolean) => void;
  setSessionExpiredMessage: (msg: string | null) => void;
  setLocation: (locationId: string) => void;
  setSearchQuery: (query: string) => void;
  addRecentSearch: (query: string) => void;
  removeRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  setAiOpen: (open: boolean) => void;
  setCartOpen: (open: boolean) => void;
  setCart: (items: CartItem[]) => void;
  addToCart: (item: Omit<CartItem, 'quantity'>) => void;
  updateCartQty: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  addBooking: (booking: Omit<BookingPreviewItem, 'id' | 'code'>) => BookingPreviewItem;
  toggleFavorite: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addExpense: (entry: Omit<ExpenseEntry, 'id'>) => void;
  removeExpense: (id: string) => void;
  addTodo: (text: string, tag: TodoEntry['tag']) => void;
  toggleTodo: (id: string) => void;
  removeTodo: (id: string) => void;
  addAddress: (address: Omit<SavedAddressItem, 'id'>) => void;
  setDefaultAddress: (id: string) => void;
  removeAddress: (id: string) => void;
  toggleLikedPost: (postId: string) => void;
  updatePreferences: (patch: Partial<CustomerPreferences>) => void;
}

const INITIAL_EXPENSES: ExpenseEntry[] = [
  {
    id: 'exp-1',
    title: 'Morning Organic Veg Basket',
    category: 'Grocery',
    amount: 299,
    dateLabel: 'Today',
  },
  {
    id: 'exp-2',
    title: 'Metro & Auto Commute',
    category: 'Mobility',
    amount: 145,
    dateLabel: 'Today',
  },
  {
    id: 'exp-3',
    title: 'Broadband Monthly Plan',
    category: 'Bills',
    amount: 799,
    dateLabel: 'Yesterday',
  },
  {
    id: 'exp-4',
    title: 'South Indian Lunch Combo',
    category: 'Food',
    amount: 195,
    dateLabel: 'Yesterday',
  },
];

const INITIAL_TODOS: TodoEntry[] = [
  { id: 'td-1', text: 'Order weekly fruits & A2 milk', tag: 'Shopping', completed: false },
  { id: 'td-2', text: 'Schedule car periodic servicing', tag: 'Daily', completed: false },
  { id: 'td-3', text: 'Verify electricity bill reminder', tag: 'Bills', completed: true },
  { id: 'td-4', text: 'Book annual preventive lab checkup', tag: 'Health', completed: false },
];

const INITIAL_ADDRESSES: SavedAddressItem[] = [
  {
    id: 'addr-home',
    label: 'Home',
    line1: '100 Feet Road, HAL 2nd Stage',
    area: 'Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    isDefault: true,
  },
  {
    id: 'addr-work',
    label: 'Work',
    line1: 'Outer Ring Road Tech Park, Tower B',
    area: 'Bellandur',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560103',
    isDefault: false,
  },
];

const RECENT_SEARCH_STORAGE_KEY = 'superapp_recent_searches';

function readInitialRecentSearches(): string[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(RECENT_SEARCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

function persistRecentSearches(items: string[]) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(RECENT_SEARCH_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export const useCustomerStore = create<CustomerState>((set) => ({
  currentUser: null,
  authChecked: false,
  sessionExpiredMessage: null,
  selectedLocation: SUPPORTED_LOCATIONS[0],
  searchQuery: '',
  aiOpen: false,
  cartOpen: false,
  cart: [],
  bookings: SAMPLE_BOOKINGS,
  favoriteIds: ['q-1', 'q-2', 'rest-1'],
  expenses: INITIAL_EXPENSES,
  todos: INITIAL_TODOS,
  addresses: INITIAL_ADDRESSES,
  likedPostIds: [],
  recentSearches: readInitialRecentSearches(),
  preferences: {
    pushNotifications: true,
    emailDigests: true,
    smsAlerts: false,
    expressAutoApplyCoupons: true,
  },
  notifications: [
    {
      id: 'notif-1',
      title: 'New Ecosystems Active',
      body: 'Automotive, Agriculture, Healthcare, Education, Travel & Wallet/Expense/To-Do tools are live.',
      timeAgo: 'Just now',
      read: false,
      category: 'System',
    },
    {
      id: 'notif-2',
      title: 'Weekend Arena Bookings Open',
      body: 'Preview interactive seat selection for movies, concerts & comedy nights.',
      timeAgo: '8m ago',
      read: false,
      category: 'Orders',
    },
    {
      id: 'notif-3',
      title: 'Healthcare Emergency Notice',
      body: 'Official free government helplines (112 / 108) are prioritized inside Healthcare.',
      timeAgo: '15m ago',
      read: false,
      category: 'Safety',
    },
  ],
  setCurrentUser: (currentUser) =>
    set({
      currentUser,
      ...(currentUser ? { sessionExpiredMessage: null } : {}),
    }),
  setAuthChecked: (authChecked) => set({ authChecked }),
  setSessionExpiredMessage: (sessionExpiredMessage) => set({ sessionExpiredMessage }),
  setLocation: (locationId) => {
    const match = SUPPORTED_LOCATIONS.find((l) => l.id === locationId);
    if (match) set({ selectedLocation: match });
  },
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  addRecentSearch: (query) =>
    set((state) => {
      const clean = query.trim();
      if (!clean) return state;
      const next = [
        clean,
        ...state.recentSearches.filter((q) => q.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 8);
      persistRecentSearches(next);
      return { recentSearches: next };
    }),
  removeRecentSearch: (query) =>
    set((state) => {
      const next = state.recentSearches.filter((q) => q !== query);
      persistRecentSearches(next);
      return { recentSearches: next };
    }),
  clearRecentSearches: () => {
    persistRecentSearches([]);
    set({ recentSearches: [] });
  },
  setAiOpen: (aiOpen) => set({ aiOpen }),
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setCart: (cart) => set({ cart }),
  addToCart: (item) =>
    set((state) => {
      const existing = state.cart.find((c) => c.id === item.id);
      if (existing) {
        return {
          cart: state.cart.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c)),
        };
      }
      return { cart: [...state.cart, { ...item, quantity: 1 }] };
    }),
  updateCartQty: (id, delta) =>
    set((state) => ({
      cart: state.cart
        .map((c) => (c.id === id ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    })),
  removeFromCart: (id) =>
    set((state) => ({
      cart: state.cart.filter((c) => c.id !== id),
    })),
  clearCart: () => set({ cart: [] }),
  addBooking: (booking) => {
    const created: BookingPreviewItem = {
      ...booking,
      id: generateTempRef('bk').toLowerCase(),
      code: generateTempRef('SA'),
    };
    set((state) => ({ bookings: [created, ...state.bookings] }));
    return created;
  },
  toggleFavorite: (id) =>
    set((state) => ({
      favoriteIds: state.favoriteIds.includes(id)
        ? state.favoriteIds.filter((f) => f !== id)
        : [...state.favoriteIds, id],
    })),
  markNotificationRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    })),
  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),
  addExpense: (entry) =>
    set((state) => ({
      expenses: [{ ...entry, id: generateTempRef('exp').toLowerCase() }, ...state.expenses],
    })),
  removeExpense: (id) =>
    set((state) => ({
      expenses: state.expenses.filter((e) => e.id !== id),
    })),
  addTodo: (text, tag) =>
    set((state) => ({
      todos: [
        { id: generateTempRef('td').toLowerCase(), text, tag, completed: false },
        ...state.todos,
      ],
    })),
  toggleTodo: (id) =>
    set((state) => ({
      todos: state.todos.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    })),
  removeTodo: (id) =>
    set((state) => ({
      todos: state.todos.filter((t) => t.id !== id),
    })),
  addAddress: (address) =>
    set((state) => {
      const nextId = generateTempRef('addr').toLowerCase();
      const baseList = address.isDefault
        ? state.addresses.map((a) => ({ ...a, isDefault: false }))
        : state.addresses;
      return {
        addresses: [{ ...address, id: nextId }, ...baseList],
      };
    }),
  setDefaultAddress: (id) =>
    set((state) => ({
      addresses: state.addresses.map((a) => ({ ...a, isDefault: a.id === id })),
    })),
  removeAddress: (id) =>
    set((state) => ({
      addresses: state.addresses.filter((a) => a.id !== id),
    })),
  toggleLikedPost: (postId) =>
    set((state) => ({
      likedPostIds: state.likedPostIds.includes(postId)
        ? state.likedPostIds.filter((id) => id !== postId)
        : [...state.likedPostIds, postId],
    })),
  updatePreferences: (patch) =>
    set((state) => ({
      preferences: { ...state.preferences, ...patch },
    })),
}));
