# Study Room device notifications

This feature uses Web Push, not a page-only timer. It can notify an opted-in browser/PWA when StudyLab is in the background or closed, subject to browser and operating-system support.

## Required Supabase Edge Function secrets

After the notification migration and Edge Functions are deployed, create a VAPID key pair and set these secrets in Supabase Dashboard → Edge Functions → Secrets:

- `STUDY_ROOM_PUSH_PUBLIC_KEY`
- `STUDY_ROOM_PUSH_PRIVATE_KEY`
- `STUDY_ROOM_PUSH_SUBJECT` (use `https://studylablk.com`)

Generate a key pair with the Web Push utility in a local terminal. Never commit the private key or put it in browser code.

## Enable the one-minute dispatcher

The migration creates a dormant `pg_cron` job named `studylab-study-room-push-dispatch`. Store the project's service-role key in Supabase Vault using this SQL in the SQL Editor:

```sql
select vault.create_secret(
  'PASTE_THE_PROJECT_SERVICE_ROLE_KEY_HERE',
  'studylab_study_room_push_service_role',
  'Used only by the Study Room Web Push cron job'
);
```

The scheduled job checks Vault each minute and calls the dispatcher only after that secret exists. The key stays out of Git and frontend JavaScript. Do not paste it into chat or a source file.

## Deployment order

1. Merge the feature PR only after reviewing it.
2. Apply the new Supabase migration.
3. Deploy both functions under `supabase/functions/`.
4. Add the three VAPID secrets above.
5. Add the Vault secret with the SQL above.
6. Check Supabase Cron → Jobs and confirm the dispatcher runs every minute.
7. Enable device alerts in Study Room on each device and allow notifications.

The dispatcher uses the existing project's Supabase service-role environment variable. It does not expose that key to the browser.

## Platform notes

- Android Chrome/Edge and desktop Chromium browsers can use Web Push with an active service worker.
- iOS/iPadOS Web Push requires StudyLab to be added to the Home Screen on supported OS versions.
- Device notification sounds are controlled by browser and OS notification settings. The in-page test sound uses Web Audio and requires a user gesture first.
- If notifications are blocked at OS level, the website cannot override that setting.
