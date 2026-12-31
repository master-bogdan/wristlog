import type { CalendarDay } from '#common';
import {
  type GarminConnection,
  GarminLimitError,
  ORIGINAL_FILE_NAME,
  reasonFor,
} from '#modules/garmin';
import type { RawDataRepository } from '#modules/storage';

type SaveOriginalFilesInput = {
  downloadActivity: GarminConnection['downloadActivity'];
  rawData: RawDataRepository;
  day: CalendarDay;
  activityIds: readonly number[];
};

/** Saves the files the watch recorded. They never change, so each is downloaded only once. */
export const saveOriginalFiles = async ({
  downloadActivity,
  rawData,
  day,
  activityIds,
}: SaveOriginalFilesInput): Promise<string[]> => {
  const failed: string[] = [];

  for (const activityId of activityIds) {
    const file = { day, activityId };

    try {
      const bytes = (await rawData.hasActivityFile(file))
        ? null
        : await downloadActivity(activityId);

      if (bytes) {
        await rawData.writeActivityFile(file, bytes);
      }
    } catch (error) {
      if (error instanceof GarminLimitError) {
        throw error;
      }

      failed.push(`${ORIGINAL_FILE_NAME} (${reasonFor(error)})`);
    }
  }

  return failed;
};
