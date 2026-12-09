export type Role = 'student' | 'admin' | 'business';

export type User = {
  id: number;
  email: string;
  role: Role;
  verified: boolean;
  university: string | null;
  businessId: number | null;
};

export type Category = { id: number; name: string };

export type DiscountSummary = {
  id: number;
  title: string;
  valueText: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  categoryId: number;
  category: string;
  business: string;
  city: string;
};

export type DiscountDetail = DiscountSummary & {
  description: string;
  conditions: string;
  address: string | null;
};

export type AdminStatus = 'pending' | 'approved' | 'rejected';

export type AdminDiscount = {
  id: number;
  title: string;
  description: string;
  conditions: string;
  valueText: string;
  status: AdminStatus;
  startDate: string;
  endDate: string;
  createdAt: string;
  categoryId: number;
  category: string;
  businessId: number;
  business: string;
  city: string;
};

export type Business = { id: number; name: string; city: string; address: string | null };

export type AuthResponse = { token: string; user: User };

/** The fields that describe an offer (used by administrators and by businesses). */
export type DiscountInput = {
  categoryId: number;
  title: string;
  description: string;
  conditions: string;
  valueText: string;
  startDate: string;
  endDate: string;
};

export type NewDiscount = DiscountInput & { businessId: number; approve: boolean };

export type BusinessAccount = { id: number; email: string; businessId: number };
