import { create } from 'zustand';
import { vendorApi } from '@/lib/api';

interface VendorSession {
  businessName: string;
  ownerName: string;
  email: string;
  city: string;
  category: string;
  status?: string;
}

interface VendorStoreState {
  isAuthenticated: boolean;
  sessionChecked: boolean;
  vendor: VendorSession;
  loginSuccess: (user: { name?: string; email: string }) => void;
  setVendorProfile: (patch: Partial<VendorSession>) => void;
  markSessionChecked: () => void;
  logout: () => void;
}

const EMPTY_VENDOR: VendorSession = {
  businessName: 'Vendor Workspace',
  ownerName: 'Partner',
  email: '',
  city: '',
  category: '',
};

export const useVendorStore = create<VendorStoreState>((set) => ({
  isAuthenticated: false,
  sessionChecked: false,
  vendor: EMPTY_VENDOR,
  loginSuccess: (user) =>
    set((state) => ({
      isAuthenticated: true,
      sessionChecked: true,
      vendor: {
        ...state.vendor,
        ownerName: user.name || state.vendor.ownerName,
        email: user.email,
      },
    })),
  setVendorProfile: (patch) =>
    set((state) => ({
      vendor: { ...state.vendor, ...patch },
    })),
  markSessionChecked: () => set({ sessionChecked: true }),
  logout: () => {
    void vendorApi.auth.logout().catch(() => undefined);
    set({ isAuthenticated: false, vendor: EMPTY_VENDOR });
  },
}));

