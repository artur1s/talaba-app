import type { AdminDiscount } from './types';

export type RootStackParamList = {
  Discounts: undefined;
  Detail: { id: number };
  Login: undefined;
  Register: undefined;
  Profile: undefined;
  VerifyStudent: undefined;
  Favourites: undefined;
  AdminDiscounts: undefined;
  AdminCreateDiscount: { discount?: AdminDiscount } | undefined;
  AdminBusinesses: undefined;
  AdminBusinessAccount: { businessId: number; businessName: string };
  BusinessDiscounts: undefined;
  BusinessDiscountForm: { discount?: AdminDiscount } | undefined;
};
