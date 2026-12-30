import * as z from 'zod/mini';

/** 0 turns automatic sync off. */
export const SYNC_INTERVAL_HOURS = [0, 1, 3, 6, 12, 24] as const;

/** True for a folder inside the vault: no absolute path and no way out through "..". */
export const isVaultFolder = (path: string): boolean => {
  const segments = path.split(/[\\/]/);

  return segments.every((segment) => segment.trim() !== '' && segment !== '.' && segment !== '..');
};

// Each value falls back on its own, so one bad entry in the saved file doesn't reset the others.
const settingsSchema = z.object({
  dataFolder: z.catch(z.string().check(z.refine(isVaultFolder)), 'Wristlog'),
  units: z.catch(z.enum(['metric', 'imperial']), 'metric'),
  syncIntervalHours: z.catch(z.literal(SYNC_INTERVAL_HOURS), 6),
  /** The name of the entry in Obsidian's secure storage, never the key itself. */
  garminKeyName: z.catch(z.string(), ''),
  metrics: z.catch(z.record(z.string(), z.boolean()), {}),
});

export type Settings = z.infer<typeof settingsSchema>;

export const parseSettings = (saved: unknown): Settings => {
  const result = settingsSchema.safeParse(saved);

  return result.success ? result.data : settingsSchema.parse({});
};
