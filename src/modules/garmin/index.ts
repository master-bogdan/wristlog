/** Garmin requests, access tokens and turning raw data into daily values. */
export { toDailyValues } from './services/daily-values.service.ts';
export { fetchDays } from './services/fetch-days.service.ts';
export {
  connectToGarmin,
  GarminKeyError,
  type ReadGarmin,
} from './services/garmin-connection.service.ts';
