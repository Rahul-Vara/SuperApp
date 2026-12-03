import { create } from 'zustand';
import type { CategorySummary, UserSummary } from '@superapp/types';
import { adminApi } from '@/lib/api';

interface AdminStoreState {
  isAuthenticated: boolean;
  sessionChecked: boolean;
  adminEmail: string;
  adminUser: UserSummary | null;
  categories: CategorySummary[];
  defaultCommissionRate: number;
  maintenanceMode: boolean;
  loginSuccess: (user: UserSummary) => void;
  markSessionChecked: () => void;
  logout: () => void;
  toggleCategoryActive: (id: string) => void;
  toggleCategoryVisible: (id: string) => void;
  setCategoriesFromApi: (items: CategorySummary[]) => void;
  setPlatformSettings: (commissionRate: number, maintenanceMode: boolean) => void;
}

export const useAdminStore = create<AdminStoreState>((set) => ({
  isAuthenticated: false,
  sessionChecked: false,
  adminEmail: '',
  adminUser: null,
  categories: [],
  defaultCommissionRate: 10,
  maintenanceMode: false,
  loginSuccess: (user) =>
    set({
      isAuthenticated: true,
      sessionChecked: true,
      adminEmail: user.email,
      adminUser: user,
    }),
  markSessionChecked: () => set({ sessionChecked: true }),
  logout: () => {
    void adminApi.auth.logout().catch(() => undefined);
    set({ isAuthenticated: false, adminEmail: '', adminUser: null });
  },
  toggleCategoryActive: (id) =>
    set((state) => ({
      categories: state.categories.map((c) => (c.id === id ? { ...c, isActive: !c.isActive } : c)),
    })),
  toggleCategoryVisible: (id) =>
    set((state) => ({
      categories: state.categories.map((c) =>
        c.id === id ? { ...c, isVisible: !(c.isVisible ?? true) } : c,
      ),
    })),
  setCategoriesFromApi: (items) => set({ categories: items }),
  setPlatformSettings: (defaultCommissionRate, maintenanceMode) =>
    set({ defaultCommissionRate, maintenanceMode }),
}));
