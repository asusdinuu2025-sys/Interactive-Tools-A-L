/* =========================================================
   STUDY LAB — SUPABASE STUDENT ACCOUNT
   Google and guest Supabase identity + cloud profile.
   The browser stores only the Supabase auth session so the
   same student can be recognised on later visits to this browser.
   ========================================================= */

(function () {
  "use strict";

  const CONFIG = {
    url: "https://zpvatyxdbshjuqgtexzw.supabase.co",
    publishableKey: "sb_publishable_zd8S3PcyicJX6Cgyh0ez8A_sUSTCuiB"
  };

  if (
    !window.supabase ||
    typeof window.supabase.createClient !== "function"
  ) {
    window.StudyLabAccount = {
      ready: Promise.reject(new Error("Supabase client unavailable")),
      client: null,
      user: null,
      profile: null
    };
    return;
  }

  // Supabase can briefly reject a freshly issued access token when the
  // PostgREST verifier's clock is slightly behind the Auth server. Retry only
  // that specific 401 once the timestamp has had time to become valid.
  async function fetchWithJwtClockSkewRetry(input, init) {
    const request = new Request(input, init);
    const retryDelays = [500, 1500, 3000];
    const isRestRequest = new URL(request.url).pathname.startsWith("/rest/v1/");

    for (let attempt = 0; ; attempt += 1) {
      const response = await fetch(request.clone());
      if (!isRestRequest || response.status !== 401 || attempt >= retryDelays.length) {
        return response;
      }

      const payload = await response.clone().json().catch(() => null);
      const detail = [
        payload?.code || "",
        payload?.message || "",
        payload?.details || ""
      ].join(" ");
      if (!/PGRST303|JWT.{0,80}(?:issued|future)/i.test(detail)) return response;

      await new Promise(resolve => window.setTimeout(resolve, retryDelays[attempt]));
    }
  }

  // Capture the return before Supabase removes its auth parameters.
  const callbackUrl = new URL(window.location.href);
  const callbackSearch = callbackUrl.searchParams;
  const callbackHash = new URLSearchParams(callbackUrl.hash.slice(1));
  const hasGoogleReturn = callbackSearch.has("code") || callbackHash.has("access_token");
  const errorParams = [callbackSearch, callbackHash].find(params =>
    params.has("error_description") || params.has("error_code") || params.has("error")
  );
  const errorDetails = errorParams
    ? [errorParams.get("error"), errorParams.get("error_code"), errorParams.get("error_description")].join(" ")
    : "";
  const callbackError = !errorParams ? "" :
    /identity_already_exists|already.*linked|already.*connected/i.test(errorDetails) ? "already-linked" :
    /access_denied|cancelled|canceled/i.test(errorDetails) ? "cancelled" : "failed";

  const client = window.supabase.createClient(
    CONFIG.url,
    CONFIG.publishableKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      },
      global: {
        fetch: fetchWithJwtClockSkewRetry
      }
    }
  );

  let user = null;
  let profile = null;

  // The subject-selection migration may not yet be installed on every
  // Supabase environment (notably Netlify deploy previews). Keep account
  // access working against the older profile schema, and automatically use
  // the new column once the migration is available.
  const PROFILE_COLUMNS = "id,display_name,username,bio,school,phone,exam_year,study_stream,gender,profile_completed_at,created_at,updated_at";
  const PROFILE_COLUMNS_WITH_SUBJECTS = PROFILE_COLUMNS.replace(",gender", ",study_subjects,gender");
  let supportsStudySubjects = true;

  function isMissingStudySubjectsColumn(error) {
    const detail = [error?.code, error?.message, error?.details, error?.hint].join(" ");
    return /(?:42703|PGRST204|PGRST200)/i.test(detail) &&
      /study_subjects|column.*does not exist|schema cache/i.test(detail);
  }

  async function runProfileQuery(buildQuery) {
    let result = await buildQuery(supportsStudySubjects);
    if (result?.error && supportsStudySubjects && isMissingStudySubjectsColumn(result.error)) {
      supportsStudySubjects = false;
      result = await buildQuery(false);
    }
    if (result?.error) throw result.error;
    return result;
  }

  // Coarse account/device analytics only. Do not count preview layouts,
  // screen widths, page refreshes or embedded Study Room frames as devices.
  const deviceTrackingHost = ["studylablk.com","www.studylablk.com","studylablk.netlify.app"].includes(location.hostname);
  const deviceReports = new Map();
  function deviceCategory(n = navigator) {
    const ua = String(n.userAgent || ""), platform = String(n.platform || "");
    if (/iPad|Tablet|PlayBook|Silk/i.test(ua) ||
        (/Mac/i.test(platform) && Number(n.maxTouchPoints) > 1) ||
        (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "tablet";
    if (n.userAgentData?.mobile === true || /iPhone|iPod|Windows Phone|Android.*Mobile|Mobile/i.test(ua)) return "mobile";
    if (n.userAgentData?.mobile === false || /Windows|Macintosh|MacIntel|Linux|CrOS|X11/i.test(ua+" "+platform)) return "desktop";
    return "unknown";
  }
  function recordDevice() {
    if (!deviceTrackingHost || window.top !== window || !user?.id ||
        document.visibilityState === "hidden") return;
    const category = deviceCategory();
    const day = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Colombo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
    const key = user.id+":"+Boolean(user.is_anonymous)+":"+category;
    if (deviceReports.get(key) === day) return;
    const storageKey = "sl-device-report-v1:"+key;
    try { if (localStorage.getItem(storageKey) === day) return; } catch (_) {}
    deviceReports.set(key,day);
    // Delay until outside Supabase auth callbacks; reporting never blocks login.
    const expected = user.id, anonymous = Boolean(user.is_anonymous);
    setTimeout(async () => {
      if (user?.id !== expected || Boolean(user.is_anonymous) !== anonymous) {
        deviceReports.delete(key); return;
      }
      try {
        const result = await client.rpc("studylab_record_device",{p_device:category});
        if (result.error) throw result.error;
        try { localStorage.setItem(storageKey,day); } catch (_) {}
      } catch (_) { deviceReports.delete(key); }
    },0);
  }


  // Restore existing sessions only. New visitors choose Google or Guest.
  async function restoreSession() {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    const session = data?.session || null;
    if (session?.user) user = session.user;
    return session;
  }

  async function loadProfile() {
    if (!user) return null;

    const { data } = await runProfileQuery(includeSubjects => client
      .from("studylab_profiles")
      .select(includeSubjects ? PROFILE_COLUMNS_WITH_SUBJECTS : PROFILE_COLUMNS)
      .eq("id", user.id)
      .maybeSingle());

    profile = data || null;
    return profile;
  }

  function isProfileComplete(p) {
    return Boolean(p?.profile_completed_at && p?.display_name &&
      !/^Student\d{4}$/.test(String(p.display_name)) &&
      String(p.school || "").trim() && String(p.phone || "").trim() &&
      p?.exam_year && p?.study_stream && ["male", "female"].includes(p?.gender));
  }

  function makeDefaultStudentName() {
    if (!user?.id) return "Student0000";

    const compactId = user.id.replace(/-/g, "").slice(0, 8);
    const numericPart = parseInt(compactId, 16);

    if (!Number.isFinite(numericPart)) {
      return "Student0000";
    }

    return "Student" +
      String(numericPart % 10000).padStart(4, "0");
  }

  async function ensureProfileRow() {
    if (!user) return null;
    if (profile) return profile;

    const { data } = await runProfileQuery(includeSubjects => client
      .from("studylab_profiles")
      .upsert(
        {
          id: user.id,
          display_name: makeDefaultStudentName(),
          updated_at: new Date().toISOString()
        },
        { onConflict: "id" }
      )
      .select(includeSubjects ? PROFILE_COLUMNS_WITH_SUBJECTS : PROFILE_COLUMNS)
      .single());

    profile = data;
    return profile;
  }

  async function saveProfile(name, details = {}) {
    const cleanName = String(name || "")
      .trim()
      .replace(/\s+/g, " ");

    if (cleanName.length < 2) throw new Error("Please enter your name.");
    if (cleanName.length > 60) throw new Error("Please keep your name under 60 characters.");
    if (!user) await ready;

    const cleanUsername = String(details.username || "").trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      throw new Error("Username must be 3–24 characters using lowercase letters, numbers, or underscores.");
    }

    const requireFullProfile = details.require_full_profile === true;
    const cleanOptional = value => {
      const result = String(value || "").trim().replace(/\s+/g, " ");
      return result || null;
    };
    const school = cleanOptional(details.school);
    const phone = cleanOptional(details.phone);
    const examYear = String(details.exam_year || "").trim();
    const studyStream = String(details.study_stream || "").trim();
    const allowedSubjects = new Set(["Combined Mathematics","Physics","Chemistry","Biology","Agricultural Science","Information & Communication Technology (ICT)","Accounting","Business Studies","Economics","Geography","Political Science","History","Logic & Scientific Method","Engineering Technology","Bio Systems Technology","Science for Technology","Art","Dancing","Music","Drama & Theatre","Sinhala","Tamil","English","Japanese","French","German","Buddhist Civilization","Christian Civilization","Hindu Civilization","Islam","Other"]);
    const studySubjects = Array.isArray(details.study_subjects)
      ? [...new Set(details.study_subjects.map(value => String(value || "").trim()).filter(value => allowedSubjects.has(value)))]
      : (Array.isArray(profile?.study_subjects) ? profile.study_subjects : []);
    if (Array.isArray(details.study_subjects) && studySubjects.length !== 3) throw new Error("Please choose exactly three A/L subjects.");
    const gender = String(details.gender || "").trim();

    if (school && school.length < 2) throw new Error("Please enter a valid school name.");
    if (requireFullProfile && !school) throw new Error("Please enter your school name.");

    const phoneDigits = phone ? phone.replace(/\D/g, "") : "";
    if (phone && (phoneDigits.length < 9 || phoneDigits.length > 12)) {
      throw new Error("Please enter a valid mobile number (9–12 digits, including country code if used).");
    }
    if (requireFullProfile && !phone) {
      throw new Error("Please enter your mobile number.");
    }

    if (window.StudyLabBatches) await window.StudyLabBatches.refresh(client);
    if (window.StudyLabBatches ? !window.StudyLabBatches.allowed(examYear,profile?.exam_year) : !/^(?:\d{4}|Other)$/.test(examYear)) {
      throw new Error("Please choose your A/L examination year.");
    }
    if (!["Physical Science", "Biological Science", "Other"].includes(studyStream)) {
      throw new Error("Please choose your study stream.");
    }
    if (gender && !["male", "female"].includes(gender)) {
      throw new Error("Please choose a valid profile icon.");
    }
    if (requireFullProfile && !["male", "female"].includes(gender)) {
      throw new Error("Please choose a profile icon.");
    }

    const fullDetailsComplete = Boolean(
      school && school.length >= 2 &&
      phone && phoneDigits.length >= 9 && phoneDigits.length <= 12 &&
      ["male", "female"].includes(gender)
    );
    const now = new Date().toISOString();
    let data;
    try {
      ({ data } = await runProfileQuery(includeSubjects => client
        .from("studylab_profiles")
        .upsert({
          id: user.id,
          display_name: cleanName,
          username: cleanUsername,
          school,
          phone,
          exam_year: examYear,
          study_stream: studyStream,
          ...(includeSubjects ? { study_subjects: studySubjects } : {}),
          gender: gender || null,
          profile_completed_at: fullDetailsComplete ? (profile?.profile_completed_at || now) : null,
          updated_at: now
        }, { onConflict: "id" })
        .select(includeSubjects ? PROFILE_COLUMNS_WITH_SUBJECTS : PROFILE_COLUMNS)
        .single()));
    } catch (error) {
      if (error.code === "23505" && String(error.message || "").includes("studylab_profiles_username_unique")) {
        throw new Error("That username is already taken. Please choose another.");
      }
      throw error;
    }
    profile = data;
    return profile;
  }

  // Bio is edited only from View Profile. Full profile edits never reset it.
  async function saveBio(value) {
    if (!user) await ready;
    if (!user?.id || user.is_anonymous) {
      throw new Error("Sign in to your StudyLab account to edit your bio.");
    }
    const cleanBio = String(value || "").trim().replace(/\s+/g, " ");
    if (Array.from(cleanBio).length > 35) {
      throw new Error("Bio must be 35 characters or fewer.");
    }
    const { data } = await runProfileQuery(includeSubjects => client
      .from("studylab_profiles")
      .update({bio: cleanBio || null, updated_at: new Date().toISOString()})
      .eq("id", user.id)
      .select(includeSubjects ? PROFILE_COLUMNS_WITH_SUBJECTS : PROFILE_COLUMNS)
      .single());
    profile = data;
    return data;
  }

  async function getProfile(force = false) {
    if (!user) await ready;
    if (!force && profile) return profile;
    return loadProfile();
  }

  async function updateProfileFromAuth() {
    const result = await loadProfile().catch(() => null);
    profile = result || profile;
    return profile;
  }

  let resolveReady;
  let readyResolved = false;
  let initializedUserId = "";
  let activationPromise = null;
  let startupError = null;
  let authIntent = "";
  let authReturn = null;
  try {
    const stored = sessionStorage.getItem("studylab-auth-intent");
    if (stored === "signup" || stored === "login") authIntent = stored;
  } catch (_) {}

  const returningIntent = authIntent;
  const ready = new Promise(resolve => { resolveReady = resolve; });

  function clearCallbackError() {
    if (!errorParams) return;
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    for (const key of ["error", "error_code", "error_description"]) {
      if (callbackSearch.has(key)) url.searchParams.delete(key);
      if (callbackHash.has(key)) hash.delete(key);
    }
    if (["error", "error_code", "error_description"].some(key => callbackHash.has(key))) url.hash = hash.toString();
    history.replaceState(history.state, "", url.href);
  }

  function setAuthIntent(value) {
    authIntent = value === "signup" || value === "login" ? value : "";
    try {
      if (authIntent) sessionStorage.setItem("studylab-auth-intent", authIntent);
      else sessionStorage.removeItem("studylab-auth-intent");
    } catch (_) {}
  }

  async function activateSession(session, options = {}) {
    if (!session?.user) throw new Error("StudyLab could not start your account session.");
    if (initializedUserId === session.user.id) return user;
    if (activationPromise) return activationPromise;
    activationPromise = (async function () {
      user = session.user;
      await loadProfile();
      if (options.existingOnly && !profile) {
        const { error } = await client.auth.signOut({ scope: "local" });
        if (error) throw error;
        user = null;
        startupError = "no-profile";
        setAuthIntent("");
        return null;
      }
      // Only anonymous Guest sessions may absorb the old local-only profile.
      if (!profile && options.migrateLegacy && user.is_anonymous) {
        try {
          const raw = localStorage.getItem("studyLabProfile");
          const local = raw ? JSON.parse(raw) : null;
          if (local?.name) {
            const legacyName = String(local.name).trim().replace(/\s+/g, " ");
            if (legacyName.length >= 2 && legacyName.length <= 60) {
              const { data: migrated } = await runProfileQuery(includeSubjects => client.from("studylab_profiles")
                .upsert({ id: user.id, display_name: legacyName, updated_at: new Date().toISOString() }, { onConflict: "id" })
                .select(includeSubjects ? PROFILE_COLUMNS_WITH_SUBJECTS : PROFILE_COLUMNS).single());
              profile = migrated;
              localStorage.removeItem("studyLabProfile");
            }
          }
        } catch (error) { console.warn("StudyLab legacy profile migration:", error); }
      }
      if (!profile) await ensureProfileRow();
      initializedUserId = user.id;
      if (!readyResolved) { readyResolved = true; resolveReady(user); }
      recordDevice();
      return user;
    })();
    try { return await activationPromise; }
    finally { activationPromise = null; }
  }

  async function continueAsGuest() {
    const { data, error } = await client.auth.signInAnonymously();
    if (error) throw error;
    setAuthIntent("");
    return activateSession(data?.session, { migrateLegacy: true });
  }

  async function signInWithGoogle(intent) {
    if (intent !== "signup" && intent !== "login") throw new Error("Choose New User or Existing User.");
    setAuthIntent(intent);
    const options = {
      redirectTo: window.location.origin + "/",
      queryParams: { prompt: "select_account" },
      skipBrowserRedirect: true
    };
    try {
      const request = { provider: "google", options };
      // Guest conversion uses the same identity and preserves its cloud data.
      const { data, error } = intent === "signup" && user?.is_anonymous
        ? await client.auth.linkIdentity(request)
        : await client.auth.signInWithOAuth(request);
      if (error) throw error;
      if (!data?.url) throw new Error("Google did not return a sign-in address.");
      window.location.assign(data.url);
    } catch (error) {
      setAuthIntent("");
      throw error;
    }
  }

  async function signOut() {
    const { error } = await client.auth.signOut();
    if (error) throw error;
    user = null;
    profile = null;
    initializedUserId = "";
    setAuthIntent("");
  }

  async function retryStartup() {
    startupError = null;
    if (callbackError) {
      authReturn = { intent: returningIntent, issue: callbackError };
      setAuthIntent("");
    }
    try {
      const session = await restoreSession();
      clearCallbackError();
      if (hasGoogleReturn && (!session?.user || session.user.is_anonymous)) {
        authReturn = { intent: returningIntent, issue: "failed" };
        setAuthIntent("");
      } else if (!session && authIntent) {
        authReturn = { intent: returningIntent, issue: "cancelled" };
        setAuthIntent("");
      }
      if (!session) return false;
      // Existing User may use an existing profile only, including after retry.
      const activeUser = await activateSession(session, {
        migrateLegacy: true,
        existingOnly: authIntent === "login" && !session.user.is_anonymous
      });
      if (activeUser) {
        // Profile onboarding can still read this intent for the current page.
        try { sessionStorage.removeItem("studylab-auth-intent"); } catch (_) {}
      }
      return Boolean(activeUser);
    } catch (error) {
      startupError = error;
      if (hasGoogleReturn && !user) authReturn ||= { intent: returningIntent, issue: "failed" };
      console.warn("StudyLab session restore:", error);
      return false;
    }
  }

  const startup = retryStartup();

  client.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      user = session.user;
      if (event === "USER_UPDATED" && initializedUserId) Promise.resolve().then(updateProfileFromAuth);
      if (initializedUserId === user.id) recordDevice();
    } else if (event === "SIGNED_OUT") {
      user = null; profile = null; initializedUserId = "";
    }
  });

  window.StudyLabAccount = {
    client, ready, startup, continueAsGuest, signInWithGoogle, signOut, retryStartup,
    getStartupError: () => startupError,
    getAuthReturn: () => authReturn,
    getAuthIntent: () => authIntent,
    clearAuthIntent: () => setAuthIntent(""),
    getSuggestedDisplayName: () => {
      const metadata = user?.user_metadata || {};
      return String(metadata.full_name || metadata.name || metadata.given_name || "").trim();
    },
    getUser: () => user, getProfile, saveProfile, saveBio
  };

  document.addEventListener("visibilitychange", () => { if (initializedUserId === user?.id) recordDevice(); });
  window.addEventListener("online", () => { if (initializedUserId === user?.id) recordDevice(); });

  // The Study Room page now owns its profile gate and displays the existing
  // profile modal over the room itself. Do not redirect away from the room.

})();
