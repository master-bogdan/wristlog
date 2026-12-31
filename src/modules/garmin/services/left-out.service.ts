import { PEOPLE_FIELDS } from '../constants/datasets.constants.ts';

export const withoutFields = (activity: object, fields: ReadonlySet<string>): object =>
  Object.fromEntries(Object.entries(activity).filter(([field]) => !fields.has(field)));

/** Removes people from responses that an older version saved. Null when there are none. */
export const withoutPeople = (
  responses: Record<string, unknown>,
): Record<string, unknown> | null => {
  const saved: unknown[] = Array.isArray(responses.activities) ? responses.activities : [];
  const activities = saved.map((activity) =>
    typeof activity === 'object' && activity ? withoutFields(activity, PEOPLE_FIELDS) : activity,
  );
  const hasPeople = JSON.stringify(activities) !== JSON.stringify(saved);

  return hasPeople ? { ...responses, activities } : null;
};
