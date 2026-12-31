const fs = require("node:fs");
const assert = require("node:assert/strict");

const read = path => fs.readFileSync(path, "utf8");
const sw = read("service-worker.js");
const client = read("assets/js/study-room.js");
const migration = read("supabase/migrations/20261226160000_study_room_device_notifications.sql");
const dispatcher = read("supabase/functions/study-room-push-dispatch/index.ts");
const config = read("supabase/functions/study-room-push-config/index.ts");
const room = read("study-room.html");
const realtime = read("assets/js/study-room-realtime.js");

assert.match(sw, /addEventListener\(["']push["']/);
assert.match(sw, /showNotification/);
assert.match(sw, /notificationclick/);
assert.match(client, /Notification\.requestPermission/);
assert.match(client, /pushManager\.subscribe/);
assert.match(client, /study_room_notification_subscriptions/);
assert.match(client, /Test sound/);
assert.match(client, /STUDYLAB_PUSH_NOTIFICATION/);
assert.match(migration, /study_room_notification_subscriptions/);
assert.match(migration, /study_room_claim_notification_events/);
assert.match(migration, /study_room_finish_notification_event/);
assert.match(migration, /enqueue_study_target_notification/);
assert.match(migration, /enqueue_pomodoro_notification/);
assert.match(migration, /after insert or update of phase on study_room_private\.pomodoro_runs/i);
assert.match(migration, /tg_op = 'INSERT'\s+or old\.phase in \('idle',\s*'complete',\s*'stopped',\s*'focus_paused'\)/i);
assert.match(dispatcher, /webpush\.sendNotification/);
assert.match(dispatcher, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(config, /STUDY_ROOM_PUSH_PUBLIC_KEY/);
assert.match(room, /assets\/js\/study-room\.js\?v=20261231-redesign-v21/);
assert.doesNotMatch(room, /assets\/js\/study-room-notifications\.js/);
assert.match(realtime, /getClient:\s*\(\)\s*=>\s*client/);
assert.match(realtime, /studylab:study-room-member-state/);
assert.doesNotMatch(client, /SUPABASE_SERVICE_ROLE_KEY|STUDY_ROOM_PUSH_PRIVATE_KEY/);

console.log("Study Room device notification checks passed.");
