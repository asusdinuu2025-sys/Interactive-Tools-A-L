# Guardian chat and post-check architecture

The experimental Instant Public post-check lane has been retired. Do not install or recreate its 2-second watchdog or 3-second worker Cron schedules.

When Guardian is OFF, the master switch bypasses Guardian moderation on chat messages, social posts and social comments. The custom-word trigger and deterministic Guardian rules are also gated by the same master and per-surface switches. Normal account/profile validation, upload validation, database ownership policies and the independent chat rate limit remain in force.

When Guardian is ON for a surface, the client performs a synchronous pre-publication check through `studylab-guardian-live`. The database trigger independently requires a short-lived, one-use approval permit before accepting the matching text. If the moderation service is unavailable, the submission fails closed. Chat, posts and comments use this same synchronous path; there is no post-publication removal window and no polling worker.

The legacy chat preference value `public` is treated as `instant` for compatibility. Administrators may select only Instant Private or Strict. The worker queue tables and Edge Function are retained for compatibility but are not used; the dispatcher and enqueue functions are inert, and the old Cron jobs are unscheduled.

Guardian remains OFF by default. This change does not enable it or modify any moderation switches. Re-enable Guardian only through the admin settings after reviewing the moderation policy and service configuration.
