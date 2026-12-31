import * as z from 'zod/mini';

/** 0 turns automatic sync off. */
export const SYNC_INTERVAL_HOURS = [0, 1, 3, 6, 12, 24] as const;

/**
 * True for a folder inside the vault: no absolute path, also not as "C:" or "file:", and no way
 * out through "..". Hidden folders are refused too, because they belong to Obsidian, Git and others.
 */
export const isVaultFolder = (path: string): boolean => {
  const segments = path.split(/[\\/]/);

  return segments.every(
    (segment) => segment.trim() !== '' && !segment.includes(':') && !segment.startsWith('.'),
  );
};

/** A wrong value costs only its own switch. Otherwise metrics that are off would come back on. */
const switches = z.pipe(
  z.record(z.string(), z.unknown()),
  z.transform((saved) =>
    Object.fromEntries(
      Object.entries(saved).flatMap(([id, isOn]) =>
        typeof isOn === 'boolean' ? [[id, isOn]] : [],
      ),
    ),
  ),
);

// Each value falls back on its own, so one bad entry in the saved file doesn't reset the others.
const settingsSchema = z.object({
  dataFolder: z.catch(z.string().check(z.refine(isVaultFolder)), 'Wristlog'),
  units: z.catch(z.enum(['metric', 'imperial']), 'metric'),
  syncIntervalHours: z.catch(z.literal(SYNC_INTERVAL_HOURS), 6),
  /** In days. */
  howFarBack: z.catch(z.enum(['3', '30', '90', '365', '1825', 'everything']), '90'),
  /** Nothing is imported until the person presses the start button. */
  isStarted: z.catch(z.boolean(), false),
  /** The name of the entry in Obsidian's secure storage, never the key itself. */
  garminKeyName: z.catch(z.string(), ''),
  metrics: z.catch(switches, {}),
  /** The dashboards and the cards on them. Null until the person changes one. */
  dashboards: z.catch(
    z.nullable(z.array(z.object({ name: z.string(), cards: z.array(z.string()) }))),
    null,
  ),
});

export type Settings = z.infer<typeof settingsSchema>;

export const parseSettings = (saved: unknown): Settings => {
  const result = settingsSchema.safeParse(saved);

  return result.success ? result.data : settingsSchema.parse({});
};
