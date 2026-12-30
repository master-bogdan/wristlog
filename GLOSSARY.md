# Wristlog

Wristlog is an Obsidian plugin that brings a person's own Garmin data into their vault. This glossary fixes the words used in its design, settings and docs.

## Language

**Metric**:
One kind of Garmin value that a person can choose to bring in, such as sleep score or resting heart rate.
_Avoid_: Field, stat, data type

**Sync**:
One run that brings values for the chosen **Metrics** from Garmin into the vault: the last three days again, then every **Missing day**. It only goes in that direction.
_Avoid_: Two-way sync, upload, refresh, history import

**Missing day**:
A day within the period the person chose that isn't complete: never brought in, brought in before it was final, without one of the chosen **Metrics**, or with data Garmin couldn't deliver. A day for which Garmin has nothing is not missing.
_Avoid_: Gap, backfill

**First import**:
The first **Sync**, which the person starts. Later ones run by themselves.
_Avoid_: History import, initial sync, full sync

**Raw data**:
What Garmin returned, kept unchanged. It is the master copy that **Daily values** are built from.
_Avoid_: Cache, backup, export

**Daily values**:
The clean values for one calendar day, one per **Metric**, built from **Raw data**. The day is the one Garmin assigns. A missing value stays missing and is never recorded as zero.
_Avoid_: Summary, stats

**Personal API key**:
The key a person creates in Garmin Connect so that Wristlog can read their own data. It belongs to one person and expires.
_Avoid_: Token, password, login
