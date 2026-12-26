import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const legacyServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
const serviceKey = legacyServiceKey || secretKeys.default;
if (!serviceKey) throw new Error("Supabase service key is not available.");

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function jsonResponse(body: Record<string, unknown>, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

// Only browser push providers may receive server-side requests. Never follow
// user-supplied URLs to arbitrary hosts, local networks, or metadata endpoints.
function isAllowedPushEndpoint(value: unknown) {
  if (typeof value !== "string" || value.length > 2048 || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    const host = url.hostname;
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash && (
      host === "fcm.googleapis.com" || host === "updates.push.services.mozilla.com" ||
      /^(?:[a-z0-9-]+\.)+push\.apple\.com$/.test(host) ||
      /^(?:[a-z0-9-]+\.)+notify\.windows\.com$/.test(host)
    );
  } catch { return false; }
}

function localTimeParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(part => [part.type, part.value]));
}

function dateKeyFromParts(parts: Record<string, string>) {
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function reminderOccursOnDate(reminder: Record<string, unknown>, dateKey: string) {
  const startDate = typeof reminder.date === "string" ? reminder.date : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || dateKey < startDate) return false;
  if (typeof reminder.endDate === "string" && dateKey > reminder.endDate) return false;
  const repeat = reminder.repeat === "daily" || reminder.repeat === "weekly"
    ? reminder.repeat
    : "once";
  if (repeat === "once") return dateKey === startDate && reminder.completed !== true;
  if (repeat === "daily") return true;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const current = Date.parse(`${dateKey}T00:00:00Z`);
  const dayDifference = Math.round((current - start) / 86400000);
  return dayDifference % 7 === 0;
}

function reminderIsDueNow(reminder: Record<string, unknown>, now: Date, timeZone: string) {
  const time = typeof reminder.time === "string" ? reminder.time : "";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;

  let parts: Record<string, string>;
  try {
    parts = localTimeParts(now, timeZone || "UTC");
  } catch {
    parts = localTimeParts(now, "UTC");
  }

  const localDate = dateKeyFromParts(parts);
  const [hour, minute] = time.split(":").map(Number);
  const nowAsLocalUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const [year, month, day] = localDate.split("-").map(Number);
  const previousDate = new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
  for (const candidateDate of [localDate, previousDate]) {
    if (!reminderOccursOnDate(reminder, candidateDate)) continue;
    if (reminder.repeat === "once" && reminder.completed === true) continue;
    if (reminder.repeat !== "once" && reminder.completedForDate === candidateDate) continue;
    if (Array.isArray(reminder.completedDates) && reminder.completedDates.includes(candidateDate)) continue;
    const [dueYear, dueMonth, dueDay] = candidateDate.split("-").map(Number);
    const dueAsLocalUtc = Date.UTC(dueYear, dueMonth - 1, dueDay, hour, minute, 0);
    const elapsed = nowAsLocalUtc - dueAsLocalUtc;
    // Cron runs once a minute; keep a short catch-up window for scheduler jitter.
    if (elapsed >= 0 && elapsed < 15 * 60000) return candidateDate;
  }
  return null;
}

async function hashText(value: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function topicFor(value: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  let binary = "";
  digest.forEach(byte => binary += String.fromCharCode(byte));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "").slice(0, 32);
}

function getPetName(user: Record<string, unknown>, reminder: Record<string, unknown>) {
  const key = String(reminder.petId ?? "");
  const pets = Array.isArray(user.pets) ? user.pets as Array<Record<string, unknown>> : [];
  const current = user.pet && typeof user.pet === "object"
    ? user.pet as Record<string, unknown>
    : null;
  const candidates = current ? [...pets, current] : pets;
  const pet = candidates.find(item => String(item.dbId ?? item.id ?? "") === key);
  return typeof pet?.name === "string" && pet.name.trim() ? pet.name.trim().slice(0, 60) : "вашего питомца";
}

function routinePushEvents(account: Record<string, any>, now: Date, timeZone: string) {
  const events: Array<{ id: string; date: string; petId: string; name: string; time: string; ttl: number; expiresAt: number }> = [];
  let parts, zone = timeZone || 'UTC';
  try { parts = localTimeParts(now, zone); } catch { zone = 'UTC'; parts = localTimeParts(now, zone); }
  const today = dateKeyFromParts(parts);
  const wallNow = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  const nowMs = now.getTime(), offset = wallNow - Math.floor(nowMs / 1000) * 1000;
  const tomorrow = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day + 1)).toISOString().slice(0, 10);
  const pets = new Map<string, Record<string, any>>();
  for (const pet of [...(Array.isArray(account.pets) ? account.pets : []), account.pet]) {
    if (pet && typeof pet === 'object' && !pet.isPlaceholder && (pet.dbId || pet.id)) pets.set(String(pet.dbId ?? pet.id), pet);
  }
  const completed = new Set((Array.isArray(account.completed_tasks) ? account.completed_tasks : [])
    .filter((row: any) => row && typeof row === 'object').map((row: any) => JSON.stringify([String(row.petId), String(row.date), String(row.id)])));
  for (const [petId, pet] of pets) {
    if (pet.dailyRoutinePush?.enabled !== true || !Array.isArray(pet.dailyRoutine)) continue;
    const minutes = [5, 10, 15, 30].includes(pet.dailyRoutinePush.minutes) ? pet.dailyRoutinePush.minutes : 10;
    const seen = new Set();
    for (const task of pet.dailyRoutine.slice(0, 20)) {
      if (!task || typeof task.id !== 'string' || !task.id || seen.has(task.id) || task.pushEnabled === false) continue;
      seen.add(task.id);
      const name = typeof task.name === 'string' ? task.name.trim().slice(0, 80) : '';
      if (!name) continue;
      const checks = Number.isInteger(Number(task.checks)) ? Math.max(1, Math.min(12, Number(task.checks))) : 1;
      for (let step = 1; step <= checks; step++) {
        const time = step === 1 && typeof task.time === 'string' ? task.time : task.times?.[step - 1] || task.time;
        if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) continue;
        const [hour, minute] = time.split(':').map(Number);
        const completionId = step === 1 ? task.id : `${task.id}::check:${step}`;
        for (const date of [today, tomorrow]) {
          if (completed.has(JSON.stringify([petId, date, completionId]))) continue;
          const [year, month, day] = date.split('-').map(Number);
          const wallDue = Date.UTC(year, month - 1, day, hour, minute);
          if (Math.abs(wallDue - wallNow) > 3 * 3600000) continue;
          // Convert the event's local clock time, including an intervening DST change.
          let due = wallDue - offset, valid = false;
          for (let attempt = 0; attempt < 3; attempt++) {
            const p = localTimeParts(new Date(due), zone);
            const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
            if (local === wallDue) { valid = true; break; }
            due += wallDue - local;
          }
          const elapsed = nowMs - (due - minutes * 60000);
          if (!valid || elapsed < 0 || elapsed >= 15 * 60000 || nowMs >= due) continue;
          events.push({ id: JSON.stringify(['routine', petId, task.id, step, time]), date, petId,
            name: `${name}${checks > 1 ? ` · ${step} из ${checks}` : ''}`, time, ttl: Math.max(1, Math.ceil((due - nowMs) / 1000)), expiresAt: due });
        }
      }
    }
  }
  return events;
}

function formatPushError(error: unknown) {
  const statusCode = Number((error as { statusCode?: number })?.statusCode || 0);
  return statusCode ? `push_service_${statusCode}` : "push_service_error";
}

// A test uses the same encrypted Web Push transport as scheduled reminders.
// It can only address the caller's current subscription, never another account.
async function testPush(request: Request, reply: (body: Record<string, unknown>, status?: number) => Response) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  const apiKey = request.headers.get("apikey");
  if (!token || !apiKey) return reply({ error: "authentication_required" }, 401);
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth?.user) return reply({ error: "authentication_required" }, 401);
  const client = createClient(supabaseUrl, apiKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: active, error: activeError } = await client.rpc("petcare_account_active");
  if (activeError || active !== true) return reply({ error: "authentication_required" }, 401);
  const { data: budget, error: budgetError } = await client.rpc("petcare_consume_request", { p_action: "profile-status" });
  if (budgetError || !budget?.allowed) return reply({ error: "rate_limited" }, 429);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) return reply({ error: "json_required" }, 415);
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  if (reader) for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 4096) { await reader.cancel(); return reply({ error: "request_too_large" }, 413); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let body;
  try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { return reply({ error: "invalid_request" }, 400); }
  if (body?.action !== "test" || !isAllowedPushEndpoint(body.endpoint)) return reply({ error: "invalid_request" }, 400);
  const uid = auth.user.id;
  const { data: device, error } = await admin.from("petcare_push_subscriptions")
    .select("endpoint,subscription").eq("user_id", uid).eq("endpoint", body.endpoint).maybeSingle();
  if (error) return reply({ error: "lookup_failed" }, 503);
  if (!device) return reply({ error: "subscription_missing" }, 404);
  if (device.subscription?.endpoint !== device.endpoint || !isAllowedPushEndpoint(device.subscription?.endpoint)) {
    return reply({ error: "subscription_expired" }, 410);
  }
  const { data: secrets, error: secretError } = await admin.rpc("petcare_get_push_runtime_secrets");
  if (secretError || !secrets?.vapid?.publicKey || !secrets?.vapid?.privateKey || !secrets?.vapid?.subject) {
    return reply({ error: "push_not_configured" }, 503);
  }
  const now = new Date();
  const endpointHash = await hashText(device.endpoint);
  const notificationKey = `${uid}:test:${Math.floor(now.getTime() / 60000)}`;
  const { data: attempt, error: claimError } = await admin.rpc("petcare_claim_push_delivery", {
    p_endpoint_hash: endpointHash, p_notification_key: notificationKey, p_user_id: uid,
    p_reminder_id: "__push_test__", p_due_date: now.toISOString().slice(0, 10),
  });
  if (claimError) return reply({ error: "claim_failed" }, 503);
  if (!attempt) return reply({ error: "test_recently_sent" }, 429);
  const log = (values: Record<string, unknown>) => admin.from("petcare_push_delivery_log").update(values)
    .eq("endpoint_hash", endpointHash).eq("notification_key", notificationKey).eq("attempt_count", attempt);
  try {
    await webpush.sendNotification(device.subscription, JSON.stringify({
      title: "PetCare · проверка уведомлений",
      body: "Уведомления подключены. Здесь будут ваши напоминания о питомце.",
      tag: await topicFor(notificationKey), timestamp: now.getTime(), url: "/?page=reminders",
    }), { TTL: 300, urgency: "high", timeout: 10000, vapidDetails: secrets.vapid });
    const { error: logError } = await log({ status: "sent", delivered_at: new Date().toISOString(), last_error: null });
    if (logError) return reply({ error: "delivery_status_unavailable" }, 503);
    return reply({ ok: true, accepted: true });
  } catch (sendError) {
    const code = formatPushError(sendError);
    const gone = code === "push_service_404" || code === "push_service_410";
    await log({ status: gone ? "gone" : "failed", last_error: code });
    if (gone) await admin.from("petcare_push_subscriptions").delete().eq("user_id", uid).eq("endpoint", device.endpoint);
    return reply({ error: gone ? "subscription_expired" : "push_service_unavailable" }, gone ? 410 : 502);
  }
}

Deno.serve(async request => {
  const origin = request.headers.get("origin");
  const allowed = !origin || ["https://my-petcare.ru", "https://stormman745.github.io", "https://www.stormman745.github.io", "null", "capacitor://localhost", "petcare://localhost"].includes(origin)
    || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (!allowed) return jsonResponse({ error: "forbidden" }, 403);
  const cors = { "Access-Control-Allow-Origin": origin || "https://my-petcare.ru", "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS" };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method === "POST" && !request.headers.has("x-petcare-cron-token") && request.headers.has("authorization")) {
    try { return await testPush(request, (body, status = 200) => jsonResponse(body, status, cors)); }
    catch { return jsonResponse({ error: "push_test_failed" }, 503, cors); }
  }
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);
  const suppliedToken = request.headers.get("x-petcare-cron-token") || "";
  if (suppliedToken.length < 24 || suppliedToken.length > 256) return jsonResponse({ error: "Unauthorized" }, 401);

  try {
    const { data: runtimeSecrets, error: secretError } = await admin.rpc("petcare_get_push_runtime_secrets");
    if (secretError || !runtimeSecrets?.cronToken || !runtimeSecrets?.vapid) {
      console.error("PetCare push runtime secrets are unavailable.");
      return jsonResponse({ error: "Push dispatcher is not configured" }, 503);
    }
    const receivedToken = request.headers.get("x-petcare-cron-token") || "";
    if (!constantTimeEqual(receivedToken, runtimeSecrets.cronToken)) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const vapidDetails = runtimeSecrets.vapid;
    if (!vapidDetails.subject || !vapidDetails.publicKey || !vapidDetails.privateKey) {
      return jsonResponse({ error: "Push credentials are incomplete" }, 503);
    }

    const [{ data: accounts, error: accountsError }, { data: subscriptions, error: subscriptionsError }] = await Promise.all([
      admin.rpc("petcare_get_push_schedule_data"),
      admin.from("petcare_push_subscriptions")
        .select("user_id,endpoint,subscription,timezone_name")
        .limit(5000),
    ]);
    if (accountsError || subscriptionsError) {
      console.error("PetCare push data lookup failed.", accountsError?.code || subscriptionsError?.code || "unknown");
      return jsonResponse({ error: "Unable to load push data" }, 500);
    }

    const accountById = new Map<string, Record<string, unknown>>();
    for (const account of accounts || []) accountById.set(String(account.user_id), account);

    let sent = 0;
    let skipped = 0;
    let failed = 0;
    const now = new Date();
    const jobs: Array<()=>Promise<void>>=[];
    for (const device of subscriptions || []) {
      const userId = String(device.user_id);
      const account = accountById.get(userId);
      const subscription = device.subscription;
      if (!account || !subscription?.endpoint || subscription.endpoint !== device.endpoint ||
          !isAllowedPushEndpoint(subscription.endpoint) || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
        skipped += 1;
        continue;
      }
      const reminders = Array.isArray(account.reminders)
        ? account.reminders as Array<Record<string, unknown>>
        : [];
      const endpointHash = await hashText(String(device.endpoint));

      const routineEvents = routinePushEvents(account, now, String(device.timezone_name || 'UTC'));
      for (const reminder of [...reminders, ...routineEvents]) {
        const routine = routineEvents.includes(reminder as any);
        const dueDate = routine ? String(reminder.date) : reminderIsDueNow(reminder, now, String(device.timezone_name || "UTC"));
        const reminderId = String(reminder.id ?? "");
        const reminderText = typeof reminder.name === "string" ? reminder.name.trim().slice(0, 180) : "";
        if (!dueDate || !reminderId || !reminderText) continue;

        jobs.push(async()=>{
        if (routine && Number(reminder.expiresAt) <= Date.now()) { skipped += 1; return; }
        const notificationKey = routine ? JSON.stringify([userId, reminderId, dueDate]) : `${userId}:${reminderId}:${dueDate}`;
        const {data:attemptCount,error:claimError}=await admin.rpc("petcare_claim_push_delivery",{
            p_endpoint_hash:endpointHash,p_notification_key:notificationKey,p_user_id:userId,p_reminder_id:reminderId,p_due_date:dueDate,
        });
        if(claimError){failed+=1;return;}
        if(!attemptCount){skipped+=1;return;}

        const petName = getPetName(account, reminder);
        const title = petName === "вашего питомца" ? "Напоминание PetCare" : `${petName}: напоминание`;
        const notificationTag = await topicFor(notificationKey);
        const body = `${routine ? 'Скоро: ' : ''}${reminderText}${reminder.time ? ` · ${reminder.time}` : ""}`;
        try {
          // A busy provider/claim must not turn an advance alert into a late one.
          const ttl = routine ? Math.ceil((Number(reminder.expiresAt) - Date.now()) / 1000) : 3600;
          if (ttl <= 0) { skipped += 1; return; }
          await webpush.sendNotification(subscription, JSON.stringify({
            title,
            body,
            tag: notificationTag,
            timestamp: now.getTime(),
            url: routine ? '/?page=home' : '/?page=reminders',
          }), {
            TTL: ttl,
            urgency: "high",
            topic: notificationTag,
            vapidDetails,
            timeout: 10000,
          });
          const { error: updateError } = await admin
            .from("petcare_push_delivery_log")
            .update({ status: "sent", delivered_at: new Date().toISOString(), last_error: null })
            .eq("endpoint_hash", endpointHash)
            .eq("notification_key", notificationKey).eq("attempt_count", attemptCount);
          if (updateError) throw updateError;
          sent += 1;
        } catch (error) {
          const errorCode = formatPushError(error);
          await admin
            .from("petcare_push_delivery_log")
            .update({ status: errorCode === "push_service_404" || errorCode === "push_service_410" ? "gone" : "failed", last_error: errorCode })
            .eq("endpoint_hash", endpointHash)
            .eq("notification_key", notificationKey).eq("attempt_count", attemptCount);
          if (errorCode === "push_service_404" || errorCode === "push_service_410") {
            await admin.from("petcare_push_subscriptions").delete().eq("endpoint", device.endpoint).eq("user_id", userId);
          }
          failed += 1;
        }
        });
      }
    }

    let next=0;const deadline=Date.now()+40000;
    await Promise.all(Array.from({length:Math.min(4,jobs.length)},async()=>{
        while(next<jobs.length&&Date.now()<deadline){const job=jobs[next++];try{await job();}catch{failed+=1;}}
    }));
    return jsonResponse({ ok: true, sent, skipped, failed, deferred:jobs.length-next });
  } catch (error) {
    console.error("PetCare push dispatcher failed:", error instanceof Error ? error.name : "UnknownError");
    return jsonResponse({ error: "Push dispatcher failed" }, 500);
  }
});

