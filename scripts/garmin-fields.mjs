const BASE_URL = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const RANGE_DAYS = 28;

// Food logs and menstrual cycle data are left out on purpose, because they are sensitive.
const endpoints = (from, to) => [
  ['Daily summaries', `/usersummary-service/v2/dailysummaries?startDate=${from}&endDate=${to}`],
  ['Stress', `/usersummary-service/stats/stress/daily/${from}/${to}`],
  ['Steps', `/usersummary-service/stats/steps/daily/${from}/${to}`],
  ['Hydration', `/usersummary-service/stats/hydration/daily/${from}/${to}`],
  ['Sleep, one day', `/sleep-service/sleep/dailySleep?date=${to}`],
  [
    'Sleep summaries',
    `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${from}&endDate=${to}`,
  ],
  ['Heart rate, one day', `/wellness-service/wellness/dailyHeartRate?date=${to}`],
  ['HRV, one day', `/hrv-service/hrv/${to}`],
  ['HRV summaries', `/hrv-service/hrv/daily/${from}/${to}`],
  [
    'Body Battery',
    `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${from}&endDate=${to}`,
  ],
  ['Blood oxygen, one day', `/wellness-service/wellness/daily/spo2acclimation/${to}`],
  ['VO2 max', `/metrics-service/metrics/maxmet/daily/${from}/${to}`],
  ['Heart rate zones', '/biometric-service/heartRateZones/v2'],
  ['Fitness age', `/fitnessage-service/fitnessage/v2/${to}`],
  ['Weight', `/weight-service/weight/range/${from}/${to}?includeAll=true`],
  [
    'Activities',
    `/activitylist-service/activities/search/activities?start=0&limit=20&startDate=${from}&endDate=${to}`,
  ],
];

/** Dates, ids and other data used as keys could reveal something, so only plain names are kept. */
const safeKey = (key) => (/^[A-Za-z_]\w*$/.test(key) && !/\d{4}/.test(key) ? key : '<key>');

const listFields = (value, path) => {
  if (Array.isArray(value)) {
    return value.length === 0
      ? [`${path}[]: empty`]
      : value.flatMap((item) => listFields(item, `${path}[]`));
  }

  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) =>
      listFields(child, path ? `${path}.${safeKey(key)}` : safeKey(key)),
    );
  }

  return [`${path}: ${value === null ? 'null' : typeof value}`];
};

/** The name and type of every field in a response, without any of its values. */
export const fieldNames = (value) => [...new Set(listFields(value, ''))].sort();

const calendarDayBefore = (now, days) => {
  const date = new Date(now);
  date.setDate(date.getDate() - days);

  // "sv-SE" writes a local date as YYYY-MM-DD.
  return date.toLocaleDateString('sv-SE');
};

const getToken = async (key, send) => {
  const response = await send(`${BASE_URL}${TOKEN_PATH}`, {
    method: 'POST',
    headers: { Authorization: `ApiKey ${key}` },
  });

  if (!response.ok) {
    throw new Error(`Garmin did not accept the key (HTTP ${response.status}).`);
  }

  return (await response.text()).trim();
};

const describeResponse = async (response) => {
  if (!response.ok) {
    return [`HTTP ${response.status}`];
  }

  const text = await response.text();

  return text ? fieldNames(JSON.parse(text)) : ['No data'];
};

/**
 * Asks Garmin for recent data and returns a Markdown list of field names. Values, the key and the
 * token never appear in it. `send` is `fetch`, or a fake in tests.
 */
export const garminFieldReport = async ({ key, now, send, pause }) => {
  const token = await getToken(key, send);
  const to = calendarDayBefore(now, 1);
  const from = calendarDayBefore(now, RANGE_DAYS);
  const sections = [];

  for (const [name, path] of endpoints(from, to)) {
    await pause();
    const response = await send(`${BASE_URL}${path}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });
    const lines = await describeResponse(response);
    sections.push(`## ${name}\n\n${lines.map((line) => `- \`${line}\``).join('\n')}\n`);
  }

  return `# Garmin fields\n\n${sections.join('\n')}`;
};
