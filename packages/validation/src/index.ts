import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().email('Please enter a valid email address'),
  phone: z
    .string()
    .regex(/^[0-9+\-\s]{8,15}$/, 'Enter a valid phone number')
    .optional(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const categorySchema = z.object({
  name: z.string().min(2).max(60),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  description: z.string().min(10).max(280),
  iconName: z.string().min(1),
  accentColor: z.string().default('blue'),
  commissionRate: z.number().min(0).max(50).default(10),
  isActive: z.boolean().default(true),
});

export const serviceRegistrationSchema = z.object({
  key: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(80),
  categorySlug: z.string().min(2),
  description: z.string().min(10).max(300),
  integrationType: z.enum(['INTERNAL', 'DIRECT_VENDOR', 'PARTNER_API', 'EXTERNAL_REDIRECT']),
  routePath: z.string().startsWith('/'),
  apiPrefix: z.string().startsWith('/api/'),
  version: z.string().default('1.0.0'),
});

export const vendorApplicationSchema = z.object({
  businessName: z.string().min(2).max(100),
  ownerName: z.string().min(2).max(80),
  email: z.string().email(),
  city: z.string().min(2).max(60),
  categorySlug: z.string().min(2),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type ServiceRegistrationInput = z.infer<typeof serviceRegistrationSchema>;
export type VendorApplicationInput = z.infer<typeof vendorApplicationSchema>;

