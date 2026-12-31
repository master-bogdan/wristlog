# Data format

Wristlog saves JSON files in the data folder, which is `Wristlog` unless you change it. You can read them with scripts, templates or AI. Every file has a `schemaVersion`, which changes only when the format does.

## Daily files

`daily/2026-12.json` holds the clean values of one month. Read these for most uses.

```json
{
  "schemaVersion": 1,
  "days": {
    "2026-12-29": {
      "sleepScore": 80,
      "steps": 9000,
      "activities": [{ "type": "running", "minutes": 30, "distanceKm": 5.01 }]
    }
  }
}
```

_(made-up values)_

- Values always use metric units.
- A value that Garmin doesn't have is left out. It is never written as zero.
- A day is the one Garmin assigns. A night belongs to the day you wake up.

| Metric                 | Values                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sleep                  | `sleepScore`, `sleepMinutes`, `deepSleepMinutes`, `lightSleepMinutes`, `remSleepMinutes`, `awakeMinutes`                                                                                      |
| Sleep need             | `sleepNeedMinutes`                                                                                                                                                                            |
| Heart rate variability | `overnightHrv`, `weeklyHrv` (average of the last 7 days), `lowestBalancedHrv` and `highestBalancedHrv` (your normal range), all in milliseconds, and `hrvStatus`, such as `BALANCED` or `LOW` |
| Heart rate             | `restingHeartRate`, `overnightHeartRate` (average during sleep), `lowestHeartRate`, `highestHeartRate`                                                                                        |
| Stress                 | `stress` (average of the day, 0–100)                                                                                                                                                          |
| Body Battery           | `highestBodyBattery`, `lowestBodyBattery`                                                                                                                                                     |
| Blood oxygen           | `bloodOxygen` (average during sleep), `lowestBloodOxygen`, in percent                                                                                                                         |
| Respiration            | `respiration` (average of the day), `lowestRespiration`, `highestRespiration`, `overnightRespiration`, in breaths per minute                                                                  |
| Steps                  | `steps`, `stepsGoal`                                                                                                                                                                          |
| Floors                 | `floorsClimbed`, `floorsDescended`, `floorsGoal`                                                                                                                                              |
| Calories               | `totalCalories`, `activeCalories`, `restingCalories`                                                                                                                                          |
| Intensity minutes      | `moderateIntensityMinutes`, `vigorousIntensityMinutes`, `weeklyIntensityMinutesGoal` (Garmin counts a vigorous minute twice towards it)                                                       |
| VO2 max                | `runningVo2Max`, `cyclingVo2Max`, only on days Garmin updates them                                                                                                                            |
| Weight                 | `weightKg`                                                                                                                                                                                    |
| Hydration              | `hydrationMl`                                                                                                                                                                                 |
| Fitness age            | `fitnessAge`, `achievableFitnessAge`, once a week for past days                                                                                                                               |
| Heart rate zones       | `zone1Start` to `zone5Start`, in beats per minute, only on days when Wristlog ran, because Garmin gives only the current zones                                                                |
| Food logs              | `caloriesEaten`, `proteinGrams`, `carbohydrateGrams`, `fatGrams`                                                                                                                              |
| Menstrual cycle        | `cycleDay`, `cyclePhase` (Garmin's number for the phase, which it doesn't explain)                                                                                                            |
| Activities             | `activities`: `id`, `type`, `name`, `start`, `minutes`, `distanceKm`, `averageHeartRate`, `calories`, `minutesInZones` (heart rate zones 1 to 5), `workouts` (names of planned workouts)      |

## Raw files

Keep them. The daily files are built only from them, so a day whose raw file is deleted also disappears from its daily file.

`raw/2026/2026-12-29.json` holds what Garmin returned for that day. The daily files are built from it.

- `importedOn` is the day it was last read from Garmin.
- `metrics` lists the metrics that were on when the day was imported.
- `responses` holds Garmin's answers, by dataset. Garmin defines these fields and can change them.
- Activities never contain names of people, photo links or comments. Garmin's number for your account stays.
- Where an activity starts and ends is there only if **Activity location** is on. The name of an activity is always there and can contain a place.
- `failed` lists what the last import of that day could not read and why, such as `sleep (HTTP 500)`.
- One answer can hold several metrics, so a raw file may include a metric that is off.

`raw/activities/2026/123.zip` is the original file of one activity, named after its `id`. It exists only when **Original activity files** is on. Wristlog saves it exactly as Garmin sends it.

To build the daily files again, run **Wristlog: Rebuild daily files from saved data**. It also removes names of people, photo links and comments that an early test version saved.
