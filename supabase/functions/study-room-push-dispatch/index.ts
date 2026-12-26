import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type NotificationEvent = {
  id: string;
  user_id: string;
  event_type: string;
  title: string;
  body: string;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const authorization = req.headers.get("Authorization") || "";
  if (!serviceRoleKey || authorization !== `Bearer ${serviceRoleKey}`) {
    return json({ error: "Unauthorized" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const vapidPublicKey = Deno.env.get("STUDY_ROOM_PUSH_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("STUDY_ROOM_PUSH_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("STUDY_ROOM_PUSH_SUBJECT") || "https://studylablk.com";

  if (!supabaseUrl || !vapidPublicKey || !vapidPrivateKey) {
    return json({ error: "Push delivery is not configured" }, 503);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    const { data: events, error: claimError } = await supabase.rpc(
      "study_room_claim_notification_events",
      { p_limit: 40 }
    );
    if (claimError) throw claimError;

    let delivered = 0;
    let expired = 0;
    let retried = 0;

    for (const event of (events || []) as NotificationEvent[]) {
      try {
        const { data: subscriptions, error: subscriptionError } = await supabase
          .from("study_room_notification_subscriptions")
          .select("id,endpoint,p256dh,auth")
          .eq("user_id", event.user_id);
        if (subscriptionError) throw subscriptionError;

        if (!subscriptions?.length) {
          await supabase.rpc("study_room_finish_notification_event", {
            p_event_id: event.id, p_success: true, p_error: null
          });
          continue;
        }

        let sent = 0;
        let failures = 0;
        for (const item of subscriptions) {
          const subscription = {
            endpoint: item.endpoint,
            keys: { p256dh: item.p256dh, auth: item.auth }
          };
          try {
            await webpush.sendNotification(subscription, JSON.stringify({
              title: event.title,
              body: event.body,
              tag: `studylab-${event.id}`,
              data: { url: "/study-room.html", eventId: event.id, eventType: event.event_type }
            }), { TTL: 3600, urgency: "normal" });
            sent++;
          } catch (error) {
            const statusCode = Number((error as { statusCode?: number })?.statusCode || 0);
            if (statusCode === 404 || statusCode === 410) {
              await supabase.from("study_room_notification_subscriptions")
                .delete().eq("id", item.id);
              expired++;
            } else {
              failures++;
            }
          }
        }

        const success = sent > 0 || (failures === 0);
        const { error: finishError } = await supabase.rpc("study_room_finish_notification_event", {
          p_event_id: event.id,
          p_success: success,
          p_error: success ? null : "All push endpoints temporarily failed"
        });
        if (finishError) throw finishError;
        if (success) delivered++;
        else retried++;
      } catch (error) {
        await supabase.rpc("study_room_finish_notification_event", {
          p_event_id: event.id,
          p_success: false,
          p_error: String(error).slice(0, 1000)
        });
        retried++;
      }
    }

    return json({ ok: true, claimed: events?.length || 0, delivered, expired, retried });
  } catch (error) {
    console.error("Study Room push dispatch failed", error);
    return json({ error: "Push dispatch failed" }, 500);
  }
});
