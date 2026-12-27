/* Admin operations: only the authorized connected PR or live deployment can mutate Supabase. */
(function () {
  "use strict";
  const mode = window.StudyLabAdminConfig?.mode || "preview";
  const preview = mode === "preview";
  const connectedPreview = mode === "connected";
  const client = window.supabase?.createClient(
    "https://zpvatyxdbshjuqgtexzw.supabase.co",
    "sb_publishable_zd8S3PcyicJX6Cgyh0ez8A_sUSTCuiB",
  );
  const KEY = "studylab-admin-preview-v1";
  const homeDashboardCards = Object.freeze({
    home_countdown: "A/L Countdown",
    home_study_room: "Live Study Room",
    home_live_now: "Live Now",
    home_student_growth: "StudyLab is Growing",
  });
  const defaultPlatformFeatures = [
    {feature: "chat", enabled: true, message: ""},
    {feature: "social", enabled: true, message: ""},
    {feature: "manual_study", enabled: true, message: ""},
    {feature: "entry_account_prompt", enabled: true, message: ""},
    {feature: "entry_profile_prompt", enabled: true, message: ""},
    ...Object.keys(homeDashboardCards).map(feature => ({feature, enabled: true, message: ""})),
  ];
  let state, user, seed, livePreviewStats = null, livePreviewError = null;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  async function rpc(name, args) {
    const r = await client.rpc(name, args);
    if (r.error) throw new Error(r.error.message);
    return r.data;
  }
  function persist() {
    localStorage.setItem(KEY, JSON.stringify(state));
  }
  function audit(action, target) {
    state.activity.unshift({
      id: "preview-" + crypto.randomUUID(),
      action,
      target,
      actor: user.id,
      created_at: new Date().toISOString(),
    });
    state.activity = state.activity.slice(0, 200);
  }
  function requireAccess() {
    if (!user) throw Error("Admin access required.");
  }
  function safeURL(value, image = false) {
    value = String(value || "").trim();
    if (!value) return "";
    if (preview && state?.media?.some((x) => x.url === value)) return value;
    if (value.length > 2048) throw Error("Link is too long.");
    if (/[\u0000-\u0020\u007f\\]/.test(value) || value.startsWith("//"))
      throw Error("Use an ordinary website link or a site-relative path.");
    // A bare domain must NOT be interpreted as a path on studylablk.netlify.app.
    // Keep single filenames such as maths.html and paths like ./lessons local.
    if (!/^[a-z][a-z0-9+.-]*:/i.test(value) &&
        !/^(?:[./?#]|[\w-]+\.html(?:[?#]|$))/i.test(value) &&
        /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::[0-9]{2,5})?(?:[/?#]|$)/i.test(value)) {
      value = "https://" + value;
    }
    const url = new URL(value, location.href);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password)
      throw Error("Only normal HTTP or HTTPS website links are supported.");
    if (image && url.origin !== location.origin && url.protocol !== "https:")
      throw Error("External image URLs must use HTTPS.");
    return value;
  }
  function validate(item) {
    if (!item.title?.trim() || item.title.length > 160)
      throw Error("Enter a title of 1–160 characters.");
    if ((item.description || "").length > 1500)
      throw Error("Description is too long.");
    // Optional metadata is stored inside the existing JSON content payload.
    // No SQL migration or broader Supabase permissions are required.
    for (const [name,limit] of [["kicker",48],["eyebrow",40],["emoji",12]]) {
      const value=String(item[name]||"").trim();
      if(value.length>limit||/[<>\u0000-\u001f\u007f]/u.test(value))
        throw Error(name+" must be "+limit+" plain-text characters or fewer.");
      if(item[name]!==undefined)item[name]=value;
    }
    if (!Number.isInteger(item.order) || item.order < 0 || item.order > 10000)
      throw Error("Order must be 0–10000.");
    if (item.kind === "card" && !item.url)
      throw Error("Add a destination link.");
    item.url = safeURL(item.url);
    item.image = safeURL(item.image, true);
    if (item.kind === "card") {
      const subjectCard=["maths.html","physics.html","chemistry.html","biology.html"]
        .includes(item.page);
      const label=String(item.button_label??"").trim();
      // Blank subject labels use the built-in preset at render time. Physics and
      // Chemistry presets are 25 characters, while the existing secure DB RPC
      // intentionally restricts stored custom labels to 22 characters.
      if(subjectCard && !label) delete item.button_label;
      else {
        if(!label||label.length>22||
           /[\u0000-\u001f<>→➔➜➡⇒➝]/u.test(label)||
           (subjectCard && label.split(/\s+/u).length>2))
          throw Error(subjectCard
            ? "Use 1–2 words, up to 22 characters, with no arrows."
            : "Button label must be 1–22 plain-text characters.");
        item.button_label=label;
      }
    }
    if (
      ![
        "index.html",
        "maths.html",
        "physics.html",
        "chemistry.html",
        "biology.html",
        "Telegram_Channels.html",
        "lesson-packs.html",
      ].includes(item.page)
    )
      throw Error("Choose a supported page.");
    return item;
  }
  async function init() {
    if (!client)
      throw Error("Could not load the account service. Reload to retry.");
    const result = await client.auth.getUser();
    if (result.error || !result.data?.user || result.data.user.is_anonymous)
      throw Error(
        "Sign in to your admin account from StudyLab, then open this page again.",
      );
    if ((await rpc("studylab_social_is_admin")) !== true)
      throw Error("This account does not have admin access.");
    user = result.data.user;
    const response = await fetch("assets/data/admin-content-seed.json");
    if (!response.ok) throw Error("Could not load existing content.");
    seed = await response.json();
    if (preview) {
      // An interrupted write or an older preview schema must not leave the
      // Overview empty. Preserve valid drafts and repair missing collections.
      let stored = null;
      try {
        stored = JSON.parse(localStorage.getItem(KEY));
      } catch (_) {
        // Invalid device data is repaired below. It is never trusted as access.
      }
      const sampleUsers = [
        {
          id: user.id,
          display_name: "Your admin account",
          username: "you",
          admin: true,
          verified: true,
          created_at: user.created_at,
        },
        ...[
          "Amani Perera",
          "Kavindu Silva",
          "Nethmi Jayasinghe",
          "Sahan Bandara",
        ].map((n, i) => ({
          id: "sample-user-" + i,
          display_name: n,
          username: n.split(" ")[0].toLowerCase(),
          admin: i === 0,
          verified: i === 1,
          created_at: "2026-11-01T00:00:00Z",
        })),
      ];
      const sameOwner = stored && typeof stored === "object" &&
        !Array.isArray(stored) && stored.owner === user.id;
      const cleanArray = (key, valid) => sameOwner && Array.isArray(stored[key])
        ? stored[key].filter(valid) : [];
      const savedFeatures = cleanArray("platformFeatures", item => item &&
        typeof item.feature === "string" && typeof item.enabled === "boolean" &&
        typeof item.message === "string" && item.message.length <= 300);
      state = {
        owner: user.id,
        content: cleanArray("content", (x) => x && typeof x.id === "string" && x.draft && typeof x.draft === "object"),
        published: cleanArray("published", (x) => x && typeof x.id === "string"),
        activity: cleanArray("activity", (x) => x && typeof x.action === "string"),
        media: cleanArray("media", (x) => x && typeof x.path === "string"),
        deleted: cleanArray("deleted", (x) => typeof x === "string"),
        popups: cleanArray("popups", (x) => x && typeof x.id === "string"),
        platformFeatures: defaultPlatformFeatures.map(setting =>
          savedFeatures.find(item => item.feature === setting.feature) || setting),
        users: cleanArray("users", (x) => x && typeof x.id === "string" &&
          typeof x.display_name === "string" && typeof x.username === "string"),
      };
      if (!state.users.some((x) => x.id === user.id)) {
        state.users.unshift(sampleUsers[0]);
      }
      if (!sameOwner || state.users.length === 1) {
        for (const u of sampleUsers.slice(1)) {
          if (!state.users.some((x) => x.id === u.id)) state.users.push(u);
        }
      }
      try {
        persist();
      } catch (_) {
        // Browsers that deny storage can still use the in-memory preview.
      }
    }
    // Read-only server-side snapshot: the existing three-admin RPC gate is
    // checked before this call. This never changes production user records.
    {
      try {
        const latest = await rpc("studylab_admin_readonly_stats_v1");
        if (latest && typeof latest === "object" &&
            Number.isFinite(Number(latest.profiles)) &&
            Number.isFinite(Number(latest.admins)) &&
            Number.isFinite(Number(latest.registered)) &&
            Number.isFinite(Number(latest.social_posts))) {
          livePreviewStats = latest;
        } else {
          livePreviewError = "The live preview data service is not available.";
        }
      } catch (error) {
        livePreviewError = error.message || "Could not load live statistics.";
      }
    }
    return { user, preview, liveData: Boolean(livePreviewStats) };
  }
  async function content(device = 'pc') {
    requireAccess();
    const rows = preview
      ? state.content
      : await rpc("studylab_admin_content_list");
    const phoneSetting = entry => /^studylab-phone-settings-(content|sections|ads)$/.test(entry.id);
    if (device === 'phone') return (rows || []).filter(entry => phoneSetting(entry) && !entry.deleted);
    const map = new Map(
      seed.map((x) => [
        x.id,
        { id: x.id, draft: x, revision: 0, published: true, builtin: true },
      ]),
    );
    for (const id of preview ? (state.deleted || []) : []) map.delete(id);
    for (const r of rows || []) {
      if (phoneSetting(r)) continue;
      if (r.deleted) {
        map.delete(r.id);
        continue;
      }
      map.set(r.id, { ...r, builtin: map.has(r.id) });
    }
    return [...map.values()];
  }
  async function save(item, revision, action) {
    requireAccess();
    validate(item);
    if (!["draft", "publish", "hide", "restore"].includes(action))
      throw Error("Invalid action.");
    if (!preview)
      return rpc("studylab_admin_action_v2", {
        p_kind: "content", p_action: action,
        p_data: { item, revision },
      });
    const old = state.content.find((x) => x.id === item.id);
    if ((old?.revision || 0) !== revision)
      throw Error("This item changed. Reload before saving.");
    const row = {
      id: item.id,
      draft: clone(item),
      revision: revision + 1,
      has_draft: action === "draft",
      published: old?.published ?? seed.some((x) => x.id === item.id),
    };
    if (action !== "draft") {
      row.published = true;
      const published = {
        ...clone(item),
        hidden:
          action === "hide" ? true : action === "restore" ? false : item.hidden,
      };
      state.published = state.published.filter((x) => x.id !== item.id);
      state.published.push(published);
      row.draft = published;
    }
    state.content = state.content.filter((x) => x.id !== item.id);
    state.content.push(row);
    audit(action, item.title);
    persist();
    return row;
  }
  async function verifyPublishedContent(item) {
    requireAccess();
    if (preview) return false;
    const {data,error}=await client.from("studylab_site_content")
      .select("id,page,payload").eq("id",item.id).maybeSingle();
    if (error) throw Error("Publication read-back failed: "+error.message);
    return Boolean(data && data.page===item.page &&
      data.payload?.id===item.id && data.payload?.hidden===false &&
      data.payload?.deleted!==true && data.payload?.resource_type===item.resource_type);
  }
  async function deleteContent(record) {
    requireAccess();
    const { id, kind, page, title } = record.draft;
    if (kind === "section" && record.builtin)
      throw Error("Built-in sections cannot be deleted. Use Hide instead.");
    if (!preview) return rpc("studylab_admin_action_v2", {
      p_kind: "content", p_action: "delete",
      p_data: { id, page, kind, revision: record.revision,
        builtin: Boolean(record.builtin) },
    });
    const current = state.content.find((x) => x.id === id);
    if ((current?.revision || 0) !== record.revision)
      throw Error("This item changed. Reload before deleting.");
    const ids = new Set([id]);
    if (kind === "section") {
      for (const x of state.content) {
        if (x.draft?.section === id) ids.add(x.id);
      }
      for (const x of state.published) {
        if (x.section === id) ids.add(x.id);
      }
    }
    state.content = state.content.filter((x) => !ids.has(x.id));
    state.published = state.published.filter((x) => !ids.has(x.id));
    state.deleted = (state.deleted || []).filter((x) => !ids.has(x));
    if (record.builtin) state.deleted.push(id);
    audit("Delete " + kind, title);
    persist();
    return { deleted: true, deleted_children: ids.size - 1 };
  }
  async function popups() {
    requireAccess();
    return preview ? clone(state.popups || []) : rpc("studylab_admin_popup_list");
  }
  async function popupRecipients(query="",page=0) {
    requireAccess();
    if (!preview) {
      const result=await rpc("studylab_admin_popup_recipients",{p_query:query,p_page:page});
      return {rows:(result?.rows||[]).slice(0,20),has_more:result?.has_more===true};
    }
    const matches=(state.users||[]).filter(u=>!u.guest&&String((u.display_name||"")+" "+(u.username||"")).toLowerCase().includes(query.toLowerCase()));
    return {rows:clone(matches.slice(page*20,page*20+20)),has_more:matches.length>(page+1)*20};
  }
  // Compute preview expiry using actual calendar months/years and PostgreSQL's
  // end-of-month clamping rather than pretending every month lasts 30 days.
  function popupExpiryAt(starts, period = "24h") {
    const date = new Date(starts);
    if (!Number.isFinite(date.getTime())) throw Error("Invalid pop-up schedule.");
    const days = {"24h": 1, "7d": 7};
    if (days[period]) return new Date(date.getTime() + days[period] * 86400000).toISOString();
    const months = {"1m": 1, "3m": 3, "6m": 6, "9m": 9, "1y": 12}[period];
    if (!months) throw Error("Choose a valid expiration period.");
    const day = date.getUTCDate();
    const targetFirst = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1,
      date.getUTCHours(),date.getUTCMinutes(),date.getUTCSeconds(),date.getUTCMilliseconds()));
    const lastDay = new Date(Date.UTC(targetFirst.getUTCFullYear(),
      targetFirst.getUTCMonth() + 1, 0)).getUTCDate();
    targetFirst.setUTCDate(Math.min(day,lastDay));
    return targetFirst.toISOString();
  }
  async function popupSet(action, data = {}) {
    requireAccess();
    if (!["create","update","delete"].includes(action))
      throw Error("Invalid popup action");
    const audience=String(data.audience||"all");
    if(action==="create"&&!["all","registered","guests","free","plus","paid","granted","selected"].includes(audience))throw Error("Invalid audience.");
    if(action==="create"&&audience==="selected"&&(!Array.isArray(data.recipient_ids)||!data.recipient_ids.length||data.recipient_ids.length>100))throw Error("Select 1–100 recipients.");
    const expiry = String(data.expiry_period || "24h");
    if (action !== "delete" &&
        !["24h","7d","1m","3m","6m","9m","1y"].includes(expiry))
      throw Error("Choose a valid expiration period.");
    if (preview) {
      const current = state.popups || [];
      if (action === "delete") {
        state.popups = current.filter(x => x.id !== data.id);
      } else {
        const old = current.find(x => x.id === data.id);
        const starts = action === "create"
          ? (data.starts_at || new Date().toISOString())
          : old?.starts_at;
        if (!starts) throw Error("Pop-up not found");
        const item = { ...data,
          link_label: String(data.link_label || "View").trim(),
          id: action === "create" ? crypto.randomUUID() : data.id,
          starts_at: starts,
          expiry_period: expiry,
          expires_at: popupExpiryAt(starts,expiry),
          audience:old?.audience||audience,recipient_count:old?.recipient_count||data.recipient_ids?.length||0,
          delivered: old?.delivered || 0,viewed:old?.viewed||0,dismissed:old?.dismissed||0,
        };
        state.popups = action === "create"
          ? [item,...current]
          : current.map(x => x.id === item.id ? item : x);
      }
      audit("Pop-up " + action, data.title || data.id);
      persist();
      return;
    }
    const payload = { ...data, link: safeURL(data.link || ""),
      link_label: String(data.link_label || "View").trim(), expiry_period: expiry };
    // New atomic server RPC ensures the selected expiry is enforced by SQL RLS
    // and the one-time claim, not merely by a browser clock.
    const targeted=action==="create"&&audience!=="all";
    const v3 = targeted
      ? await client.rpc("studylab_admin_popup_create_targeted",{p_data:payload})
      : await client.rpc("studylab_admin_popup_action_v3",{p_action:action,p_data:payload});
    if (!v3.error) {
      // Don't report publication success merely because a browser saved a
      // preview. Verify the server actually exposes the saved entry to admins.
      const current = await rpc("studylab_admin_popup_list");
      const id = String(v3.data?.id || data.id || "");
      const exists = (Array.isArray(current) ? current : [])
        .some(item => String(item.id) === id);
      if(targeted&&!current.some(item=>String(item.id)===id&&item.audience===audience&&(audience!=="selected"||Number(item.recipient_count)===new Set(data.recipient_ids).size)))
        throw Error("Targeted popup could not be verified. Check the live message list before retrying.");
      if (action === "delete" ? exists : !exists)
        throw Error("Popup write could not be verified. Check the live message list before retrying.");
      return v3.data;
    }
    // Compatibility while the pending migration is not installed: the existing
    // 24h workflow must keep working. Never silently publish a longer duration
    // as 24h, or hide genuine permission/server errors behind a fallback.
    const missingRpc = /function.*(not found|does not exist)|could not find the function|PGRST202|schema cache/i
      .test(String(v3.error.message || "") + " " + String(v3.error.code || ""));
    if (!missingRpc) throw Error(v3.error.message || "Unable to save pop-up.");
    if(targeted)throw Error("Targeted delivery needs the latest database migration. No broadcast was sent.");
    if (expiry !== "24h" && action !== "delete")
      throw Error("Extended pop-up durations are available after the pending Supabase migration is approved.");
    return rpc("studylab_admin_action_v2", {
      p_kind: "popup", p_action: action, p_data: payload,
    });
  }
  async function banUser(id, hours, reason = "") {
    requireAccess();
    if (preview) {
      if (livePreviewStats) throw Error("Read-only preview does not allow moderation.");
      const found = state.users.find(x => x.id === id);
      if (!found || found.admin || found.guest || id === user.id)
        throw Error("This account cannot be banned.");
      found.banned = hours !== 0;
      audit(hours ? "Ban account" : "Unban account", found.display_name);
      persist();
      return;
    }
    if (!client.functions?.invoke)
      throw Error("The account moderation service is not loaded.");
    const r = await client.functions.invoke("studylab-admin-ban", {
      body: { user_id: id, hours, reason },
    });
    if (r.error) {
      const details = await r.error.context?.json?.().catch(() => null);
      throw Error(details?.error || r.error.message || "Could not moderate account.");
    }
    if (!r.data?.ok) throw Error(r.data?.error || "Account moderation failed");
    return r.data;
  }
  async function users(query = "", page = 0, admins = false) {
    requireAccess();
    if (!preview)
      return rpc("studylab_admin_users", {
        p_query: query,
        p_page: page,
        p_admins: admins,
      });
    if (livePreviewStats) {
      const result = await rpc("studylab_admin_readonly_users_v1", {
        p_query: query,
        p_page: page,
        p_admins: admins,
      });
      if (!result || !Array.isArray(result.rows) ||
          !Number.isFinite(Number(result.total))) {
        throw Error("The real account list returned an unexpected response.");
      }
      return result;
    }
    const a = state.users.filter(
      (x) =>
        (!admins || x.admin) &&
        (x.display_name + " " + x.username)
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
    return { rows: a.slice(page * 20, page * 20 + 20), total: a.length };
  }
  async function setUser(id, field, value) {
    requireAccess();
    if (!["admin", "verified"].includes(field))
      throw Error("Invalid user action.");
    if (!preview)
      return rpc("studylab_admin_action_v2", {
        p_kind: "user", p_action: "set",
        p_data: { id, field, value },
      });
    if (livePreviewStats) {
      throw Error("Preview is read-only. No live account or badge changes are permitted.");
    }
    const u = state.users.find((x) => x.id === id);
    if (!u) throw Error("User not found.");
    if (field === "admin" && !value) {
      if (id === user.id)
        throw Error("Ask another admin to remove your access.");
      if (state.users.filter((x) => x.admin).length <= 1)
        throw Error("Keep at least one admin.");
    }
    u[field] = value;
    audit((value ? "Grant " : "Remove ") + field, u.display_name);
    persist();
  }
  async function activity() {
    requireAccess();
    if (!preview) return rpc("studylab_admin_activity");
    // PR previews never mutate live audit records, but authorized admins can
    // read the real audit history instead of seeing a misleading empty list.
    const local = clone(state.activity || []).map(entry =>
      ({...entry,source:"preview",can_undo:false,readonly:false}));
    try {
      const live = await rpc("studylab_admin_activity");
      const observed = (Array.isArray(live) ? live : []).map(entry =>
        ({...entry,source:"live",can_undo:false,readonly:true}));
      return [...local,...observed].sort((a,b)=>
        new Date(b.created_at).getTime()-new Date(a.created_at).getTime()).slice(0,200);
    } catch (error) {
      console.warn("StudyLab live activity preview unavailable:",error.message);
      return local;
    }
  }
  async function history(action, id = null) {
    requireAccess();
    if (!["clear","clear_all","undo"].includes(action))
      throw Error("Invalid history action.");
    if (preview) {
      if (action === "undo")
        throw Error("Undo is only available for server-verified changes.");
      const before = state.activity.length;
      state.activity = action === "clear_all" ? [] :
        state.activity.filter((item) => item.id !== id);
      if (action === "clear" && before === state.activity.length)
        throw Error("History entry no longer exists.");
      persist();
      return { cleared: before - state.activity.length };
    }
    return rpc("studylab_admin_history_set", {
      p_action: action, p_id: id,
    });
  }
  async function media() {
    requireAccess();
    if (preview) return state.media;
    const r = await client.storage
      .from("studylab-admin-media")
      .list("uploads", {
        limit: 100,
        sortBy: { column: "created_at", order: "desc" },
      });
    if (r.error) throw r.error;
    return r.data
      .filter((x) => x.id)
      .map((x) => ({
        name: x.name,
        path: "uploads/" + x.name,
        url: client.storage
          .from("studylab-admin-media")
          .getPublicUrl("uploads/" + x.name).data.publicUrl,
      }));
  }
  async function upload(file) {
    requireAccess();
    const types = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "application/pdf": "pdf",
    };
    if (!types[file.type]) throw Error("Upload a JPG, PNG, WebP or PDF file.");
    if (file.size > 5 * 1024 * 1024)
      throw Error("Files must be 5 MB or smaller.");
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const valid =
      file.type === "application/pdf"
        ? String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-"
        : file.type === "image/png"
          ? bytes[0] === 137 &&
            bytes[1] === 80 &&
            bytes[2] === 78 &&
            bytes[3] === 71
          : file.type === "image/jpeg"
            ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
            : String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
              String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
    if (!valid) throw Error("The file contents do not match its type.");
    if (preview) {
      if (file.size > 1024 * 1024)
        throw Error(
          "Preview stores files on this device. Use a file under 1 MB for this preview.",
        );
      const url = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      const item = { name: file.name, path: crypto.randomUUID(), url };
      state.media.unshift(item);
      audit("Upload preview file", file.name);
      try {
        persist();
      } catch (e) {
        state.media.shift();
        throw Error("Device storage is full. Remove a preview file and retry.");
      }
      return item;
    }
    const path = "uploads/" + crypto.randomUUID() + "." + types[file.type];
    const r = await client.storage
      .from("studylab-admin-media")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (r.error) throw r.error;
    return {
      name: file.name,
      path,
      url: client.storage.from("studylab-admin-media").getPublicUrl(path).data
        .publicUrl,
    };
  }
  async function uploadSimulation(file) {
    requireAccess();
    if (!file || !/\.html?$/i.test(file.name) ||
        !["text/html","application/octet-stream",""].includes(file.type))
      throw Error("Choose a standalone .html simulation file.");
    if (!file.size || file.size > 5 * 1024 * 1024)
      throw Error("Simulation files must be under 5 MB.");
    if (preview) throw Error("HTML publishing requires the connected admin preview.");
    const path="html/"+crypto.randomUUID()+".html";
    const result=await client.storage.from("studylab-simulations").upload(path,file,{
      contentType:"text/html",upsert:false,cacheControl:"300"
    });
    if (result.error)throw result.error;
    return {path,url:client.storage.from("studylab-simulations").getPublicUrl(path).data.publicUrl};
  }
  async function readSimulation(path) {
    requireAccess();
    if(!/^html\/[0-9a-f-]{36}\.html$/.test(String(path||"")))
      throw Error("Invalid saved simulation file.");
    if(preview) throw Error("Existing HTML previews require the connected admin deployment.");
    const {data,error}=await client.storage.from("studylab-simulations").download(path);
    if(error || !data)throw Error(error?.message||"Saved HTML is unavailable in Storage.");
    if(data.size>5*1024*1024)throw Error("The saved HTML exceeds 5 MB.");
    return await data.text();
  }
  async function removeSimulation(path) {
    requireAccess();
    if (!/^html\/[0-9a-f-]{36}\.html$/.test(String(path||"")))
      throw Error("Invalid simulation upload path.");
    if (preview) return;
    const result=await client.storage.from("studylab-simulations").remove([path]);
    if(result.error)throw result.error;
  }
  async function removeMedia(path) {
    requireAccess();
    if (preview) {
      state.media = state.media.filter((x) => x.path !== path);
      audit("Remove preview file", path);
      persist();
      return;
    }
    const r = await client.storage.from("studylab-admin-media").remove([path]);
    if (r.error) throw r.error;
  }

  async function studyMusicTracks() {
    requireAccess();
    if (preview) return clone(state.studyMusic || []);
    const result = await client.from("studylab_music_tracks")
      .select("id,title,artist,storage_path,is_published,sort_order,created_at")
      .order("sort_order", {ascending: true})
      .order("created_at", {ascending: false});
    if (result.error) {
      if (["PGRST205", "42P01", "PGRST202"].includes(result.error.code)) {
        throw Error("Study Music needs the Study Music database migration before the library can be managed.");
      }
      throw Error(result.error.message);
    }
    return (result.data || []).map(track => ({
      ...track,
      url: client.storage.from("studylab-study-music").getPublicUrl(track.storage_path).data?.publicUrl || ""
    }));
  }

  async function uploadStudyMusic(file, title, artist) {
    requireAccess();
    if (preview || connectedPreview) throw Error("Music uploads require the live admin dashboard.");
    if (!file || typeof file.slice !== "function" || !Number.isFinite(file.size)) throw Error("Choose an audio file first.");
    if (file.size < 1 || file.size > 26214400) throw Error("Audio files must be between 1 byte and 25 MB.");
    const extension = String(file.name || "").toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || "";
    const mimeByExtension = {
      mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac",
      ogg: "audio/ogg", wav: "audio/wav", flac: "audio/flac"
    };
    const mime = mimeByExtension[extension];
    if (!mime) throw Error("Use MP3, M4A, AAC, OGG, WAV or FLAC audio.");
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const ascii = (offset, value) => value.split("").every((char, index) => header[offset + index] === char.charCodeAt(0));
    const signatureValid = extension === "mp3"
      ? ascii(0, "ID3") || (header[0] === 255 && (header[1] & 224) === 224)
      : extension === "m4a"
        ? ascii(4, "ftyp")
        : extension === "aac"
          ? header[0] === 255 && (header[1] & 246) === 240
          : extension === "ogg"
            ? ascii(0, "OggS")
            : extension === "wav"
              ? ascii(0, "RIFF") && ascii(8, "WAVE")
              : ascii(0, "fLaC");
    if (!signatureValid) throw Error("The selected file does not look like a valid " + extension.toUpperCase() + " audio file.");
    const cleanTitle = String(title || "").trim();
    const cleanArtist = String(artist || "").trim();
    if (!cleanTitle || cleanTitle.length > 100) throw Error("Enter a title between 1 and 100 characters.");
    if (cleanArtist.length > 100) throw Error("Artist names must be 100 characters or fewer.");
    const path = "tracks/" + crypto.randomUUID() + "." + extension;
    const bucket = client.storage.from("studylab-study-music");
    const uploaded = await bucket.upload(path, file, {
      contentType: mime,
      cacheControl: "3600",
      upsert: false
    });
    if (uploaded.error) throw Error(uploaded.error.message);
    const inserted = await client.from("studylab_music_tracks").insert({
      title: cleanTitle,
      artist: cleanArtist,
      storage_path: path,
      is_published: true
    }).select("id,title,artist,storage_path,is_published,sort_order,created_at").single();
    if (inserted.error || !inserted.data) {
      const cleanup = await bucket.remove([path]);
      if (cleanup.error) console.warn("StudyLab music upload cleanup:", cleanup.error);
      throw Error(inserted.error?.message || "The audio file uploaded, but its library entry could not be saved.");
    }
    return {
      ...inserted.data,
      url: bucket.getPublicUrl(path).data?.publicUrl || ""
    };
  }

  async function setStudyMusicPublished(id, published) {
    requireAccess();
    if (preview || connectedPreview) throw Error("Music publishing controls require the live admin dashboard.");
    if (!/^[0-9a-f-]{36}$/i.test(String(id || "")) || typeof published !== "boolean") throw Error("Invalid music track setting.");
    const result = await client.from("studylab_music_tracks")
      .update({is_published: published})
      .eq("id", id)
      .select("id,is_published")
      .single();
    if (result.error || !result.data) throw Error(result.error?.message || "The track setting could not be saved.");
    return result.data;
  }

  async function removeStudyMusic(id, path) {
    requireAccess();
    if (preview || connectedPreview) throw Error("Music removal requires the live admin dashboard.");
    if (!/^[0-9a-f-]{36}$/i.test(String(id || "")) ||
        !/^tracks\/[0-9a-f-]{8}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{12}\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(String(path || ""))) {
      throw Error("Invalid music track reference.");
    }
    const removed = await client.from("studylab_music_tracks").delete().eq("id", id).eq("storage_path", path);
    if (removed.error) throw Error(removed.error.message);
    const storage = await client.storage.from("studylab-study-music").remove([path]);
    if (storage.error) throw Error("The track was removed from the library, but its audio file cleanup failed: " + storage.error.message);
    return true;
  }

  function reset() {
    requireAccess();
    if (!preview) throw Error("Only available in preview.");
    localStorage.removeItem(KEY);
    location.reload();
  }
  async function guardianPreview(input) {
    requireAccess();
    const r = await client.functions.invoke("studylab-guardian-preview", { body: input });
    if (r.error) throw Error("Guardian server unavailable or access denied.");
    return r.data;
  }
  async function guardianSettings(settings) {
    requireAccess();
    if (preview || connectedPreview) throw Error("Preview cannot change live Guardian settings.");
    return rpc("studylab_guardian_settings", { p_settings: settings ?? null });
  }
  window.StudyLabAdminAPI = Object.freeze({
    adsAccount: () => preview || connectedPreview ? null : { client, getUser: () => user },
    adSettings: async (settings) => {
      requireAccess();
      if(settings===undefined)return rpc("studylab_ad_settings",{});
      if(preview||connectedPreview)throw Error("Advertising settings require the live dashboard.");
      return rpc("studylab_admin_ad_settings",{p_settings:settings});
    },
    homeBannerMode: async () => {
      requireAccess();
      return rpc("studylab_home_banner_mode",{});
    },
    homeBannerEnabled: async () => {
      requireAccess();
      return rpc("studylab_home_banner_enabled",{});
    },
    setHomeBannerEnabled: async (enabled) => {
      requireAccess();
      if(preview||connectedPreview)throw Error("Home banner settings require the live dashboard.");
      if(typeof enabled!=="boolean")throw Error("Choose whether Home banner ads are enabled.");
      return rpc("studylab_admin_set_home_banner_enabled",{p_enabled:enabled});
    },
    setHomeBannerMode: async (mode) => {
      requireAccess();
      if(preview||connectedPreview)throw Error("Home banner settings require the live dashboard.");
      if(!["announcements","monetag"].includes(mode))throw Error("Choose a supported Home banner source.");
      return rpc("studylab_admin_set_home_banner_mode",{p_mode:mode});
    },
    adStats: async () => {
      requireAccess();
      return rpc("studylab_admin_ad_stats",{});
    },
    campaigns: async (before) => {
      requireAccess();
      return rpc("studylab_admin_sponsored_campaigns", {p_before: before});
    },
    advertiserLookup: async (query) => {
      requireAccess();
      if (preview || connectedPreview) throw Error("Advertiser verification is available in the live dashboard.");
      return rpc("studylab_admin_advertiser_lookup", { p_query: query });
    },
    adMedia: async () => {
      requireAccess();
      if (preview) return [];
      const rows = await rpc("studylab_admin_ad_media", {});
      return rows.map(row => ({ name: row.path.split("/").at(-1), url: window.StudyLabAdMedia?.url(row.path) })).filter(item => item.url);
    },
    adPublicationStats: async () => {
      requireAccess();
      return rpc("studylab_admin_ad_publication_stats", {});
    },
    campaignAction: async (operation, data) => {
      requireAccess();
      if (preview || connectedPreview) throw Error("Campaign changes require the live dashboard.");
      const method = {
        save: "studylab_admin_save_ad_creative", delete: "studylab_admin_delete_ad",
        pause: "studylab_admin_pause_campaign",
        review: "studylab_admin_review_campaign", allow: "studylab_admin_allow_advertiser",
        renew: "studylab_admin_record_campaign_renewal",
      }[operation];
      if (!method) throw Error("Unknown campaign action.");
      return rpc(method, data);
    },
    expenses: async (before) => {
      requireAccess();
      return rpc("studylab_admin_expenses", {p_before: before});
    },
    recordExpense: async (expense) => {
      requireAccess();
      if (preview || connectedPreview) throw Error("Expenses require the live dashboard.");
      return rpc("studylab_admin_record_expense", expense);
    },
    revenuePeriods: async () => {
      requireAccess();
      return rpc("studylab_admin_revenue_periods");
    },
    examBatches: async()=>{
      requireAccess();
      if(preview)return {...window.StudyLabBatches.defaults(),preview:true};
      try{return await rpc("studylab_exam_batches");}
      catch(error){if(connectedPreview)return {...window.StudyLabBatches.defaults(),preview:true};throw error;}
    },
    setExamBatch: async(year,date,status)=>{
      requireAccess();if(preview||connectedPreview)throw Error("Batch changes require the live admin dashboard.");
      return rpc("studylab_admin_set_exam_batch",{p_year:year,p_exam_date:date||null,p_status:status});
    },
    homeDashboardCards,
    pwaPromotionSettings:async()=>{
      requireAccess();
      if(preview)return {enabled:true,delay_seconds:15,cooldown_days:7,audience:"all",preview:true};
      const config=await rpc("studylab_pwa_promotion_settings");
      if(!config||typeof config.enabled!=="boolean")throw Error("PWA promotion settings migration is not installed.");
      return config;
    },
    pwaPromotionAnalytics:async()=>{
      requireAccess();
      if(preview)throw Error("Live installation analytics are unavailable in this preview.");
      return rpc("studylab_admin_pwa_promotion_analytics");
    },
    savePwaPromotionSettings:async(config)=>{
      requireAccess();
      if(preview||connectedPreview)throw Error("PWA promotion settings require the live admin dashboard.");
      if(!config||typeof config.enabled!=="boolean"||
        ![5,15,30,60].includes(config.delay_seconds)||
        ![0,1,3,7].includes(config.cooldown_days)||
        !["all","guest","registered"].includes(config.audience))throw Error("Invalid PWA promotion settings.");
      const result=await client.from("studylab_pwa_promotion_config")
        .update({enabled:config.enabled,delay_seconds:config.delay_seconds,cooldown_days:config.cooldown_days,audience:config.audience})
        .eq("singleton",true).select("enabled,delay_seconds,cooldown_days,audience").single();
      if(result.error||!result.data)throw Error(result.error?.message||"PWA promotion settings were not saved.");
      return result.data;
    },
    platformStatus: async () => {
      requireAccess();
      if (preview) return clone(defaultPlatformFeatures.map(setting =>
        state.platformFeatures?.find(saved => saved.feature === setting.feature) || setting));
      const { data, error } = await client.rpc("studylab_platform_status");
      if (error?.code === "PGRST202" || error?.code === "42883") {
        throw Error("Chat and Social controls need the platform-controls migration on this database.");
      }
      if (error) throw Error(error.message);
      const settings = new Map(Array.isArray(data) ? data.filter(setting =>
        typeof setting?.feature === "string" && typeof setting.enabled === "boolean")
        .map(setting => [setting.feature, setting]) : []);
      if (!settings.has("chat") || !settings.has("social")) {
        throw Error("The server did not return both Chat and Social settings.");
      }
      return defaultPlatformFeatures.map(setting => settings.get(setting.feature) ||
        (setting.feature === "manual_study"
          ? {...setting, enabled: false, message: "Manual study control requires the latest database migration.", unavailable: true}
          : {...setting, unavailable: true}));
    },
    setPlatformFeature: async (feature, enabled, message) => {
      requireAccess();
      if (!defaultPlatformFeatures.some(setting => setting.feature === feature) ||
          typeof enabled !== "boolean") throw Error("Invalid feature setting.");
      const maintenanceMessage = enabled ? "" : String(message || "").trim();
      if (maintenanceMessage.length > 300) throw Error("Use a maintenance message of 300 characters or fewer.");
      if (connectedPreview) throw Error("Feature controls require the live dashboard.");
      if (preview) {
        state.platformFeatures = [...(state.platformFeatures || defaultPlatformFeatures).filter(setting =>
          setting.feature !== feature), {feature, enabled, message: maintenanceMessage}];
        audit(enabled ? "Enable feature" : "Disable feature",feature);
        persist();
        return;
      }
      return rpc("studylab_admin_set_feature", {p_feature: feature, p_enabled: enabled, p_message: maintenanceMessage});
    },
    studyMusicTracks,
    uploadStudyMusic,
    setStudyMusicPublished,
    removeStudyMusic,
    studyMetrics: async () => {requireAccess();return rpc("studylab_admin_study_metrics");},
    registrationGrowth: async (range, start, end) => {
      requireAccess();
      return rpc("studylab_admin_registration_growth", {p_range: range, p_start: start, p_end: end});
    },
    guardianPreview,
    guardianSettings,
    plusBillingSummary:async(environment='live')=>{requireAccess();if(!['live','sandbox'].includes(environment))throw Error('Invalid billing environment.');return rpc('studylab_plus_admin_billing_summary',{p_environment:environment});},
    plusStatus:async(id)=>{requireAccess();return rpc('studylab_plus_admin_status',id?{p_user:id}:{});},
    plusGrant:async(id,days)=>{requireAccess();if(preview||connectedPreview)throw Error('Plus changes require the live admin dashboard.');return rpc('studylab_plus_admin_grant',{p_user:id,p_days:days});},
    plusEnable:async(value)=>{requireAccess();if(preview||connectedPreview)throw Error('Plus changes require the live admin dashboard.');return rpc('studylab_plus_admin_enable',{p_enabled:value});},
    verificationQueue:async()=>{requireAccess();return rpc('studylab_verification_queue');},
    reviewVerification:async(id,approve)=>{requireAccess();if(preview)throw Error('Read-only preview: use the approved live admin deployment.');return rpc('studylab_review_verification',{p_user:id,p_approve:approve});},
    deviceOverview:async(range="30",audience="registered")=>{
      requireAccess();
      if(preview&&!livePreviewStats)throw Error("Historical device statistics are not connected in this preview.");
      if(!["7","30","90","all"].includes(range)||!["registered","guest"].includes(audience))throw Error("Invalid device report filters.");
      return rpc("studylab_admin_device_history",{p_range:range,p_audience:audience});
    },
    guardianPostStatus:async()=>{requireAccess();if(preview||connectedPreview)throw Error("Live status is unavailable in preview.");return rpc("studylab_guardian_post_status");},
    guardianChatMode:async(value)=>{requireAccess();if(preview||connectedPreview)throw Error("Preview cannot change live chat mode.");return value===undefined?rpc("studylab_guardian_chat_mode"):rpc("studylab_guardian_set_chat_mode",{p_mode:value});},
    guardianWords:async(value)=>{requireAccess();if(preview||connectedPreview)throw Error("Preview cannot change live word settings.");return rpc("studylab_guardian_words",value?{p_enabled:value.enabled,p_words:value.words,p_version:value.version}:{});},
    guardianHistory: async()=>{requireAccess();return rpc("studylab_guardian_history");},
    init,
    content,
    save,
    verifyPublishedContent,
    deleteContent,
    popups,
    popupSet,
    popupRecipients,
    banUser,
    users,
    setUser,
    activity,
    history,
    media,
    upload,
    removeMedia,
    uploadSimulation,
    readSimulation,
    removeSimulation,
    reset,
    validate,
    safeURL,
    preview,
    connectedPreview,
    get readonlyLive() { return preview && Boolean(livePreviewStats); },
    get liveStats() { return livePreviewStats ? clone(livePreviewStats) : null; },
    get liveStatsError() { return livePreviewError; },
    previewKey: KEY,
  });
})();
