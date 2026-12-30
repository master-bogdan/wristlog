/** Garmin requests, access tokens and turning raw data into daily values. */
export { toDailyValues } from './services/daily-values.service.ts';
export { activityIds, fetchDays } from './services/fetch-days.service.ts';
export {
  connectToGarmin,
  type GarminConnection,
  GarminKeyError,
  GarminLimitError,
  reasonFor,
} from './services/garmin-connection.service.ts';
