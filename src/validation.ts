import { z } from 'zod';

export const createMonitorSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long'),
  url: z
    .url('URL must be a valid address')
    .refine(
      (value) => value.startsWith('http://') || value.startsWith('https://'),
      'URL must start with http:// or https://',
    ),
  intervalMinutes: z.number().int().min(1).max(60).default(5),
});

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;

export const statsQuerySchema = z.object({
  hours: z.coerce.number().int().min(1).max(720).default(24),
});