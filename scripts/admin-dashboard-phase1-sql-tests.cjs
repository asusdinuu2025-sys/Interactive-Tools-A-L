const assert = require("node:assert/strict");
const fs = require("node:fs");
const { PGlite } = require("@electric-sql/pglite");

async function main() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE SCHEMA storage;
    CREATE SCHEMA studylab_private;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE FUNCTION public.studylab_social_is_admin() RETURNS boolean LANGUAGE sql STABLE AS
      $$ SELECT auth.uid() = '00000000-0000-0000-0000-000000000001'::uuid $$;
    CREATE TABLE auth.users (created_at timestamptz, is_anonymous boolean);
    CREATE TABLE studylab_private.activity (actor uuid, action text, target text);
    CREATE TABLE storage.objects (bucket_id text);
    CREATE TABLE public.studylab_social_posts (created_at timestamptz, author_id uuid, status text);
    CREATE TABLE public.studylab_social_comments (created_at timestamptz, author_id uuid, status text);
    CREATE TABLE public.studylab_social_likes (created_at timestamptz, user_id uuid);
    CREATE TABLE public.studylab_social_post_reactions (created_at timestamptz, user_id uuid);
    CREATE TABLE public.studylab_social_post_images (id integer);
    CREATE TABLE public.studylab_social_reports (id integer);
    CREATE TABLE public.studylab_social_notifications (id integer);
    CREATE TABLE public.studylab_chat_reactions (id integer);
    CREATE TABLE public.studylab_chat_messages (id integer);
    ALTER TABLE public.studylab_chat_messages ENABLE ROW LEVEL SECURITY;
    CREATE POLICY test_chat_access ON public.studylab_chat_messages TO authenticated USING (true) WITH CHECK (true);
    GRANT SELECT, INSERT ON public.studylab_chat_messages TO authenticated;
    INSERT INTO public.studylab_chat_messages VALUES (1);
    INSERT INTO auth.users VALUES ('2024-01-01 18:29Z', false), ('2024-01-01 18:30Z', false),
      ('2024-01-01 18:30Z', true);
    INSERT INTO public.studylab_social_posts VALUES ('2024-01-01 18:30Z',
      '00000000-0000-0000-0000-000000000002', 'approved');
  `);
  for (const file of ["20261130100000_admin_registration_growth.sql", "20261130100100_admin_platform_controls.sql", "20261130100200_admin_revenue_periods.sql", "20261130100300_admin_operating_expenses.sql", "20261130100400_admin_sponsored_campaigns.sql"]) {
    await db.exec(fs.readFileSync("supabase/migrations/" + file, "utf8"));
  }
  await db.exec("SET ROLE authenticated; SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002'");
  await assert.rejects(db.query("SELECT public.studylab_admin_registration_growth('today')"), /Admin access required/);
  await assert.rejects(db.query("SELECT public.studylab_admin_set_feature('chat',false,'')"), /Admin access required/);
  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
  assert.equal((await db.query("SELECT public.studylab_admin_revenue_periods() AS data")).rows[0].data, null);
  await db.exec(`RESET ROLE;
    CREATE TABLE public.studylab_plus_billing_payments
      (environment text, currency text, state text, amount_minor integer, recorded_at timestamptz);
    INSERT INTO public.studylab_plus_billing_payments VALUES
      ('live','LKR','confirmed',49900,now()),
      ('sandbox','LKR','confirmed',99900,now()),
      ('live','LKR','refunded',149900,now());
    SET ROLE authenticated;`);
  const revenue = (await db.query("SELECT public.studylab_admin_revenue_periods() AS data")).rows[0].data;
  assert.equal(revenue.today, "49900");
  assert.equal(revenue.lifetime, "49900");
  await db.query("SELECT public.studylab_admin_record_expense('Netlify',500,'2024-01-02','Invoice')");
  await db.query("SELECT public.studylab_admin_record_expense('Netlify',600,'2024-01-02','Corrected invoice',1)");
  await assert.rejects(db.query("SELECT public.studylab_admin_record_expense('Netlify',700,'2024-01-02','Already corrected',1)"), /duplicate key/);
  const expenses = (await db.query("SELECT public.studylab_admin_expenses() AS data")).rows[0].data;
  assert.deepEqual(expenses.map(({amount_minor, corrected}) => [amount_minor, corrected]),
    [["600", false], ["500", true]]);
  const result = await db.query("SELECT public.studylab_admin_registration_growth('custom','2024-01-02','2024-01-02') AS data");
  const data = result.rows[0].data;
  assert.equal(data.total, 2);
  assert.equal(data.added, 1);
  assert.equal(data.previous, 1);
  assert.deepEqual(data.social.heatmap, [{ day: 2, hour: 0, count: 1 }]);
  await db.query("SELECT public.studylab_admin_set_feature('chat',false,'Back shortly')");
  assert.equal((await db.query("SELECT * FROM public.studylab_chat_messages")).rows.length, 0);
  await assert.rejects(db.query("INSERT INTO public.studylab_chat_messages VALUES (2)"), /row-level security/);
  assert.equal((await db.query("SELECT public.studylab_feature_enabled('social') AS enabled")).rows[0].enabled, true);
  await db.query("SELECT public.studylab_admin_set_feature('chat',true,'')");
  assert.deepEqual((await db.query("SELECT * FROM public.studylab_chat_messages")).rows, [{id: 1}]);
  await db.exec("RESET ROLE");
  assert.equal((await db.query("SELECT * FROM studylab_private.activity")).rows.length, 4);

  const visibilityMigration = fs.readFileSync(
    "supabase/migrations/20261202161044_home_dashboard_visibility.sql", "utf8");
  const features = ["home_countdown", "home_live_now", "home_student_growth", "home_study_room"];
  const readStatus = async () => (await db.query("SELECT public.studylab_platform_status() AS data")).rows[0].data;
  const readVisibility = async () => (await readStatus()).filter(setting => features.includes(setting.feature));
  const writeVisibility = "SELECT public.studylab_admin_set_feature($1,$2,'')";
  await db.exec(visibilityMigration);
  await db.exec("SET ROLE anon; SET request.jwt.claim.sub = ''");
  const defaults = await readVisibility();
  assert.deepEqual(defaults.map(setting => setting.feature), features);
  assert.ok(defaults.every(setting => setting.enabled && setting.modified_by === null));
  await assert.rejects(db.query(writeVisibility, [features[0], false]), /permission denied/);
  await db.exec("SET ROLE authenticated; SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002'");
  await assert.rejects(db.query(writeVisibility, [features[0], false]), /Admin access required/);
  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
  await db.query(writeVisibility, [features[0], false]);
  assert.equal((await readVisibility())[0].modified_by, "00000000-0000-0000-0000-000000000001");

  await db.exec("RESET ROLE");
  await db.exec(visibilityMigration);
  const audit = (await db.query("SELECT actor, action, target FROM studylab_private.activity WHERE target = $1",
    [features[0]])).rows;
  assert.deepEqual(audit, [{actor: "00000000-0000-0000-0000-000000000001",
    action: "Disable feature", target: features[0]}]);
  await db.exec("SET ROLE anon; SET request.jwt.claim.sub = ''");
  const guestVisibility = await readVisibility();
  assert.deepEqual(guestVisibility.map(setting => setting.enabled), [false, true, true, true]);
  assert.ok(guestVisibility.every(setting => setting.modified_by === null));
  for (const student of ["00000000-0000-0000-0000-000000000002", "00000000-0000-0000-0000-000000000003"]) {
    await db.exec("SET ROLE authenticated");
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [student]);
    assert.deepEqual(await readVisibility(), guestVisibility);
  }
  assert.ok((await readStatus()).filter(setting => !features.includes(setting.feature))
    .every(setting => setting.enabled));
  await db.exec("RESET ROLE");
  await db.exec(`CREATE FUNCTION public.studylab_plus_status() RETURNS jsonb LANGUAGE sql STABLE AS
    $$ SELECT jsonb_build_object('active', auth.uid() = '00000000-0000-0000-0000-000000000003'::uuid) $$;
    SET ROLE authenticated;
  `);
  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
  const publish = "SELECT public.studylab_admin_publish_campaign($1,'Example','Contextual education campaign','https://example.edu/','View',15)";
  await db.query(publish, ["banner"]);
  await db.query(publish, ["center"]);
  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003'");
  const ads = async (popup) =>
    (await db.query("SELECT public.studylab_sponsored_campaigns($1) AS data", [popup])).rows[0].data;
  assert.equal((await ads(false))[0].placement, "banner");
  assert.deepEqual(await ads(true), []);
  await assert.rejects(db.query(publish, ["left"]), /Admin access required/);
  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002'");
  assert.equal((await ads(true))[0].placement, "center");
  await db.exec(`RESET ROLE;
    CREATE TABLE public.studylab_plus_billing_orders (id integer, environment text, user_id uuid);
    CREATE TABLE public.studylab_plus_billing_subscriptions
      (order_id integer, environment text, state text, paid_until timestamptz);
    INSERT INTO public.studylab_plus_billing_orders VALUES
      (1, 'live', '00000000-0000-0000-0000-000000000002');
    INSERT INTO public.studylab_plus_billing_subscriptions VALUES (1, 'live', 'active', now() + interval '1 day');
    SET ROLE authenticated;
  `);
  assert.deepEqual(await ads(true), []);
  assert.equal((await ads(false)).length, 1);
  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
  await db.query("SELECT public.studylab_admin_pause_campaign(2,true)");
  assert.deepEqual(await ads(true), []);
  assert.equal((await ads(false)).length, 1);
  await db.exec(`RESET ROLE;
    ALTER TABLE auth.users ADD COLUMN id uuid UNIQUE;
    INSERT INTO auth.users(created_at,is_anonymous,id) VALUES
      (now(),false,'00000000-0000-0000-0000-000000000004'),
      (now(),false,'00000000-0000-0000-0000-000000000005');
  `);
  for (const migration of ["20261130100500_sponsored_advertiser_review.sql", "20261130100600_sponsored_campaign_renewals.sql"]) {
    await db.exec(fs.readFileSync("supabase/migrations/" + migration, "utf8"));
  }
  await db.exec("SET ROLE authenticated");
  await db.query("SELECT public.studylab_admin_allow_advertiser('00000000-0000-0000-0000-000000000004')");
  await db.query("SELECT public.studylab_admin_allow_advertiser('00000000-0000-0000-0000-000000000005')");
  const submit = "SELECT public.studylab_advertiser_submit_popup('left','Advertiser title','Pop-up ad','https://example.edu/','View',15)";
  const own = async () => (await db.query("SELECT public.studylab_advertiser_campaigns() AS data")).rows[0].data;
  const renew = "SELECT public.studylab_advertiser_request_renewal(3)";
  const receipt = "SELECT public.studylab_admin_record_campaign_renewal(3, $1)";
  await assert.rejects(db.query(submit), /Approved advertiser account required/);

  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004'");
  await db.query(submit);
  assert.equal((await ads(true))[0].title, "Advertiser title");
  const original = Date.parse((await own())[0].expires_at);
  await db.query(renew);
  assert.equal(Date.parse((await own())[0].expires_at), original);
  await assert.rejects(db.query(receipt, ["receipt-a"]), /Admin access required/);

  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005'");
  assert.deepEqual(await own(), []);
  await assert.rejects(db.query(renew), /Campaign unavailable for renewal/);

  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
  await db.query("SELECT public.studylab_admin_review_campaign(3,'edit','Edited','Updated','https://example.edu/','View')");
  await db.query(receipt, ["receipt-a"]);
  const extended = (await ads(true))[0];
  assert.equal(extended.title, "Edited");
  assert.equal(Date.parse(extended.expires_at), original + 168 * 3600000);

  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004'");
  await db.query(renew);
  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001'");
  await assert.rejects(db.query(receipt, ["RECEIPT-A"]), /duplicate key/);
  assert.equal((await ads(true))[0].expires_at, extended.expires_at);
  await db.query("SELECT public.studylab_admin_review_campaign(3,'remove')");
  assert.deepEqual(await ads(true), []);
  await db.exec("SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004'");
  assert.equal((await own())[0].review_state, "removed");
  await assert.rejects(db.query(renew), /Campaign unavailable for renewal/);

  await db.close();
  console.log("PASS: Phase 1 analytics timezone, authorization, heatmap, table restrictions, auditable expenses and sponsored placements, including immediate publication, advertiser isolation, renewal deduplication, ad removal and Plus exclusion.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
