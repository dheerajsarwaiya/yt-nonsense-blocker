# Clean Code Principles

## 1. Guard Clauses (Avoid Unnecessary Nesting)
Handle edge cases and errors early. Return immediately when conditions aren't met. Keep the "happy path" at the lowest indentation level.

```typescript
// ❌ Avoid
function processUser(user: User | null) {
  if (user) {
    if (user.isActive) {
      if (user.hasPermission) {
        // actual logic buried deep
      }
    }
  }
}

// ✅ Prefer
function processUser(user: User | null) {
  if (!user) return null
  if (!user.isActive) throw new Error('User inactive')
  if (!user.hasPermission) throw new Error('Permission denied')
  
  // actual logic at base level
}
```

## 2. Explicit, Unambiguous Naming
Names should be self-explanatory. No abbreviations unless universally understood.

```typescript
// ❌ Avoid
const min = 8
const delay = 1000
function check(email: string) { }

// ✅ Prefer
const minPasswordLength = 8
const debounceDelayMs = 1000
function isValidEmail(email: string): boolean { }
```

**Naming conventions:**
- Booleans: prefix with `is`, `has`, `can`, `should` → `isLoading`, `hasPermission`
- Handlers: prefix with `handle` or `on` → `handleSubmit`, `onPress`
- Async functions: suffix with action → `fetchUser`, `createOrder`
- Constants: UPPER_SNAKE_CASE → `MAX_RETRY_COUNT`, `API_BASE_URL`

## 3. Self-Documenting Code
Code should explain itself through clear naming and structure. Comments explain *why*, not *what*.

```typescript
// ❌ Avoid
// Check if user can buy
if (user.age >= 21 && user.balance > price) { }

// ✅ Prefer
const isLegalAge = user.age >= MINIMUM_PURCHASE_AGE
const hasEnoughFunds = user.balance > price
if (isLegalAge && hasEnoughFunds) { }

// ✅ Good comment (explains why)
// Using 150ms delay to debounce rapid scroll events on low-end Android devices
const SCROLL_DEBOUNCE_MS = 150
```

## 4. Consistent Formatting
Match existing codebase conventions. When in doubt:
- 2-space indentation
- Single quotes for strings
- No semicolons (unless project uses them)
- Trailing commas in multiline structures
- Spaces around operators and after colons

## 5. DRY (Don't Repeat Yourself)
Abstract repeated business logic into reusable functions. But don't over-abstract—duplication is better than the wrong abstraction.

```typescript
// ❌ Avoid repeating validation logic
if (email && email.includes('@') && email.length > 5) { }
// ...later in another file
if (email && email.includes('@') && email.length > 5) { }

// ✅ Prefer
function isValidEmail(email: string): boolean {
  return Boolean(email && email.includes('@') && email.length > 5)
}
```

## 6. Fail Fast
Validate inputs at function start. Don't perform work before checking preconditions.

```typescript
function calculateDiscount(price: number, discountPercent: number): number {
  if (price < 0) throw new Error('Price cannot be negative')
  if (discountPercent < 0 || discountPercent > 100) {
    throw new Error('Discount must be between 0 and 100')
  }
  
  return price * (1 - discountPercent / 100)
}
```

## 7. No Magic Values
Extract hardcoded values into named constants.

```typescript
// ❌ Avoid
if (password.length < 8) { }
await delay(3000)
if (retryCount > 3) { }

// ✅ Prefer
const MIN_PASSWORD_LENGTH = 8
const ANIMATION_DURATION_MS = 3000
const MAX_RETRY_ATTEMPTS = 3
```

## 8. Single Responsibility & Pure Functions
Each function does one thing. Avoid side effects when possible.

```typescript
// ❌ Avoid
function calculateAndSaveTotal(items: Item[]) {
  const total = items.reduce((sum, item) => sum + item.price, 0)
  database.save({ total }) // side effect!
  sendEmail(total) // another side effect!
  return total
}

// ✅ Prefer
function calculateTotal(items: Item[]): number {
  return items.reduce((sum, item) => sum + item.price, 0)
}

// Caller handles side effects explicitly
const total = calculateTotal(items)
await saveTotal(total)
await notifyUser(total)
```

## 9. Readability Over Cleverness
Prefer clear, standard approaches over clever one-liners.

```typescript
// ❌ Avoid (clever but obscure)
const isEven = n => !(n & 1)
const result = arr.reduce((a, b) => (a.push(b * 2), a), [])

// ✅ Prefer (clear and standard)
const isEven = (n: number) => n % 2 === 0
const result = arr.map(item => item * 2)
```

## 10. No Premature Optimization
Use standard library functions. Optimize only when you've measured a bottleneck.

```typescript
// ❌ Avoid (premature optimization)
// Custom binary search for 20 items
function findUser(users: User[], id: string) { /* complex logic */ }

// ✅ Prefer (simple and clear)
const user = users.find(u => u.id === id)
```

## 11. Database Performance

### 11a. Denormalize Counts — Never Aggregate at Read Time

Never use `COUNT(*)`, `SUM()`, or `LEFT JOIN + GROUP BY` to compute stats at query time — they don't scale. Instead, maintain denormalized columns and update them on writes.

```typescript
// ❌ Avoid — counts entire table on every read
const memberCount = await db
  .select({ count: count() })
  .from(collectionMembers)
  .where(eq(collectionMembers.collectionId, id))

// ❌ Avoid — LEFT JOIN + GROUP BY to count related rows
const results = await db
  .select({ id: collections.id, mediaCount: count(collectionMedia.id) })
  .from(collections)
  .leftJoin(collectionMedia, eq(collections.id, collectionMedia.collectionId))
  .groupBy(collections.id)

// ❌ Avoid — subquery with SUM for sorting
const subquery = db
  .select({ mediaId, totalCount: sql`SUM(count)` })
  .from(sentimentStats)
  .groupBy(mediaId)
  .as("sub")
const results = await db.select(...).from(media).leftJoin(subquery, ...)

// ✅ Prefer — read a pre-computed column
const collection = await db
  .select({ mediaCount: collections.mediaCount })
  .from(collections)
  .where(eq(collections.id, id))

// ✅ Increment on write, use GREATEST for safe decrement
await db.update(collections)
  .set({ mediaCount: sql`${collections.mediaCount} + 1` })
  .where(eq(collections.id, id))

await db.update(collections)
  .set({ mediaCount: sql`GREATEST(${collections.mediaCount} - 1, 0)` })
  .where(eq(collections.id, id))
```

**Rule of thumb:** If a count/score appears in a list, card, or sort order, it must be a column — not a live query.

**Exception:** COUNT is acceptable on low-frequency write paths (e.g. enforcing `MAX_LINKS` limits during a link operation). Don't over-denormalize for things nobody reads.

**Migrations:** Always backfill when adding a denormalized column:
```sql
ALTER TABLE "bt_collections" ADD COLUMN "media_count" integer DEFAULT 0 NOT NULL;
UPDATE "bt_collections" SET "media_count" = (
  SELECT COUNT(*) FROM "bt_collection_media"
  WHERE "bt_collection_media"."collection_id" = "bt_collections"."id"
);
```

**Conditional optimization:** If a denormalized column covers the common case but a filter needs a query, branch:
```typescript
// Unfiltered → column read (zero cost), filtered → query
const totalCount = params.mediaTypeFilter
  ? await repo.getCollectionMediaCount({ collectionId, mediaTypeFilter })
  : collection.mediaCount ?? 0
```

### 11b. Batch DB Operations — No Loops Inside Transactions

Never loop individual queries inside a transaction. Use a single statement with `CASE WHEN` or `IN()`.

```typescript
// ❌ Avoid — N round-trips in a loop
await db.transaction(async (tx) => {
  for (const { mediaId, count } of decrements) {
    await tx.update(table).set({ val: sql`val - ${count}` })
      .where(eq(table.mediaId, mediaId))
  }
})

// ✅ Prefer — single UPDATE with CASE
const caseExpr = sql.join(
  decrements.map(d =>
    sql`WHEN ${table.mediaId} = ${d.mediaId} THEN GREATEST(${table.val} - ${d.count}, 0)`
  ), sql` `
)
await db.update(table)
  .set({ val: sql`CASE ${caseExpr} ELSE ${table.val} END` })
  .where(inArray(table.mediaId, mediaIds))
```

### 11c. Add Indexes on Hot-Path WHERE Columns

Every column used in a `WHERE`, `JOIN ON`, or `ORDER BY` on a frequently-hit query needs an index. Common misses:
- Foreign keys used in lookups (e.g. `followerId`, `collectionId`)
- Username/slug columns used in profile lookups
- Composite unique constraints only index the composite — add standalone indexes if you query by a single column

```typescript
// ✅ In Drizzle schema
export const usersTable = pgTable("users", { ... },
  (t) => [index("users_username_idx").on(t.username)]
)
```

### 11d. Avoid Multi-Query Waterfalls

Don't fetch data in sequence when a single JOIN can do it.

```typescript
// ❌ Avoid — two queries in series
const user = await getUser(username)
const stats = await getUserStats(user.id)

// ✅ Prefer — single query with JOIN
const result = await db
  .select({ ...userFields, ...statsFields })
  .from(users)
  .leftJoin(userStats, eq(users.id, userStats.userId))
  .where(eq(users.username, username))
```

### 11e. Use `pg_trgm` for Text Search

`ILIKE '%query%'` forces a full table scan. For user-facing search, use `pg_trgm` GIN indexes.

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX users_name_trgm_idx ON bt_users USING gin (name gin_trgm_ops);
-- Now ILIKE '%query%' uses the index
```

### 11f. Cursor Pagination over `OFFSET`

`OFFSET n` makes the DB scan and discard `n` rows on every page — cost grows linearly with page depth. Page with a `WHERE id < cursor` + `LIMIT` instead (keyset pagination), which uses the index and stays constant-time regardless of depth.

```typescript
// ❌ Avoid — OFFSET scans+discards everything before the page
const page = await db.select().from(posts)
  .orderBy(desc(posts.id)).limit(20).offset(pageNum * 20)

// ✅ Prefer — seek past the last seen id; constant cost at any depth
const page = await db.select().from(posts)
  .where(afterId ? lt(posts.id, afterId) : undefined)
  .orderBy(desc(posts.id)).limit(20)
```

---

## 12. Break Large Files Into Small Components

When a file grows beyond ~300 lines (especially React components), split it into focused modules. Each file should have a single clear responsibility.

**Structure pattern:**
```
feature/
├── index.tsx              # Main orchestrator — imports and composes
├── components/
│   ├── constants.ts       # Colors, data arrays, dimensions, types
│   ├── styles.ts          # All StyleSheet definitions
│   ├── FeatureA.tsx       # Self-contained component
│   ├── FeatureB.tsx       # Self-contained component
│   └── shared.tsx         # Small reusable pieces (badges, dots, chips)
```

**Guidelines:**
- Constants/data/types go in a dedicated file — they're imported everywhere
- Shared styles go in one `styles.ts` — avoids circular deps between components
- Each screen/section becomes its own file with a single named export
- Small reusable UI pieces (badges, indicators) can share a `shared.tsx`
- The main `index.tsx` stays slim: just imports, layout, and top-level state

**When to split:**
- File exceeds ~300 lines
- Multiple distinct visual sections or screens in one file
- You find yourself scrolling to find things
- Constants/data arrays take up significant space

---

## 13. Parse Boundary Data Through One Hardened Helper

Data crossing a boundary (DB → API → client) is in a format you don't fully control. Never sprinkle ad-hoc parsing of it across the codebase — wrap it in **one** named helper, test that helper, and call it everywhere. Duplicated parsing means the same bug gets re-introduced every time someone copy-pastes the snippet.

**Concrete pitfall — timestamps in React Native (Hermes):** Hermes' `new Date(str)` only accepts strict ISO-8601 (`T` separator, `±HH:MM`/`Z` offset). Postgres `timestamptz` (node-postgres + drizzle `mode: "string"`) serializes as `2026-06-25 16:34:56.789+00` — **space separator + short `+00` offset** — so `new Date(...)` returns `Invalid Date` → `NaN`. V8/Node parses it fine, so the bug is invisible in Node tests and only surfaces on-device (the recurring "NaNm left" / "Invalid Date" bug).

```typescript
// ❌ Avoid — bare parse of a backend timestamp, copy-pasted per component
const diff = new Date(party.endsAt).getTime() - Date.now(); // NaN on Hermes

// ✅ Prefer — one shared, tested helper; guard derived output
const endsAtMs = parseDbTimestampMs(party.endsAt);          // normalizes format
if (!Number.isFinite(endsAtMs)) return '';                  // never render "NaN"
const diff = endsAtMs - Date.now();
```

- Backend timestamps in native → always `parseDbTimestampMs`/`toIsoUtc` (`apps/native/utils/parse-db-timestamp.ts`), never bare `new Date(serverTimestamp)`.
- Guard any value derived from parsed external data with `Number.isFinite` / a fallback so a bad input can't render as `NaN`/`Invalid Date`.
- Client-generated `toISOString()` strings and numeric epochs are already safe.
- The general rule generalizes beyond dates: numbers, JSON, enums from an external boundary all deserve one validated parse point, not scattered casts.

---

## 14. Security

Distilled from a full-codebase audit. Every item below is a real bug that shipped — treat these as non-negotiable checks before merging any route, mutation, or auth-adjacent code.

### 14a. Authorize every ID-based access (IDOR)

If a request names a resource by id, the handler must prove the caller may see/change *that* resource — being authenticated is not enough. The single most common vulnerability we found.

```typescript
// ❌ Avoid — any logged-in user can read/mutate anyone's resource
groupsRouter.get("/:id", requireAuth, (c) =>
  service.getGroupWithMembers({ groupId: c.req.param("id") }))

storage.delete({ prefix, key }) // client-supplied → deletes anyone's object

// ✅ Prefer — scope to the caller; return null → 404 (don't confirm existence)
const group = await service.getGroupWithMembers({ groupId, viewerUserId })
// service: return null unless viewer is the creator or a member

if (!key.startsWith(`${user.userId}/`)) throw AppError.forbidden("Not your file")
```

Trace every user-supplied id to the query that uses it and confirm an ownership/membership/visibility predicate exists. Reading another user's private data is as much an IDOR as writing it.

### 14b. Fail closed on gates — treat "unknown" as denied

A gate that checks the *negative* leaks access to anyone in an indeterminate state. Check the authoritative positive signal.

```typescript
// ❌ Avoid — an un-verified account has isMinor === undefined → passes the gate
if (user.isMinor === true) throw AppError.forbidden(...)

// ✅ Prefer — require the authoritative "verified adult" fact
if (user.isAgeVerified !== true || user.isMinor === true) throw AppError.forbidden(...)
```

Also: when you add a new social/upload/feed/messaging surface, apply the gate there too — enforcement lives per-route, so a new route is unprotected until you add it.

### 14c. Never trust a client-supplied storage key or path

Client input must never become an object key, filename, or URL path segment verbatim — that's overwrite/delete/traversal of other users' data.

```typescript
// ❌ Avoid — client picks the key; can target another user's object
const key = body.filename || `${uuid()}.webp`

// ✅ Prefer — server mints a key namespaced to the caller
const key = `${user.userId}/${uuid()}.${ext}` // ownership is provable from the key
```

### 14d. Keep internal fields server-side — expose derived booleans

Never serialize raw internal fields (roles, tiers, DOB, enforcement state) to clients — they let anyone enumerate privileged accounts. Return purpose-built derived booleans. **Before removing a field, grep for client consumers** — this is a coordinated server+client change, not a one-line strip.

```typescript
// ❌ getUserById returns raw `role` → clients see who's staff/admin
// ✅ getPublicUserById strips role, returns { isAdmin, isReelCreator }
```

### 14e. CSPRNG + attempt caps for tokens, OTPs, codes

`Math.random()` is predictable — never use it for anything security-bearing. And any verifiable secret needs a lockout, or it's brute-forceable.

```typescript
// ❌ Avoid
const otp = String(Math.floor(100000 + Math.random() * 900000)) // predictable, unlimited guesses

// ✅ Prefer — CSPRNG + count attempts against the record, lock after N
const otp = String(randomInt(100000, 1000000))         // node:crypto
// verify: fetch the active OTP WITHOUT matching the code, increment attempts on
// mismatch, reject once attempts >= MAX (matching on the code allows infinite guesses)
```

### 14f. Compare secrets in constant time

```typescript
// ❌ Avoid — `===` short-circuits on the first differing byte (timing-observable)
if (providedKey === process.env.ADMIN_API_KEY) { }

// ✅ Prefer — length guard + timingSafeEqual (node:crypto)
if (a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))) { }
```

### 14g. Never log secrets/PII; never return internal errors to clients

```typescript
// ❌ Avoid
console.log("user:", user)                 // logs email/PII to device/server logs
console.log("jwt:", token)                 // token theft from logs
return c.json({ error: "Auth error", details: String(error) }) // leaks internals

// ✅ Prefer
if (__DEV__) console.log("jwt present:", Boolean(token))
console.error("Auth handler error:", error) // server-side only
return c.json({ error: "Authentication error" }, 500) // generic to client
```

### 14h. Rate-limit auth and expensive endpoints — fail open

No throttling on sign-in = credential stuffing; on uploads = resource abuse. Use a shared limiter, but make it **fail open** (a limiter outage must never lock users out).

```typescript
// IP-keyed on POST /auth/*, user-keyed on uploads; on Redis error → allow.
app.use("/api/auth/*", (c, next) =>
  c.req.method === "POST"
    ? rateLimit({ limit: 10, windowSeconds: 60, keyPrefix: "auth" })(c, next)
    : next())
```

### 14i. Escape/validate untrusted input into queries and external URLs

Bound parameters stop SQL injection, but not everything.

```typescript
// ❌ ILIKE with unescaped input → "%" matches everything (wildcard injection)
sql`${t.name} ilike ${`%${query}%`}`
// ❌ user id interpolated into an external URL path
this.callApi(`/track/${trackId}`)

// ✅ escape LIKE metacharacters; validate/encode path segments
const safe = query.replace(/[\\%_]/g, (c) => `\\${c}`)
if (!/^\d+$/.test(trackId)) return [null, "Invalid track id"]
```

Also cap unbounded array inputs and external fan-outs (`if (ids.length > MAX) throw ...`), and move heavy fan-out (per-item external calls) to a queue rather than the request path.

---

## 15. Integrity & Correctness Gotchas

Sharp, real bugs that type-checking won't catch.

### 15a. `onConflictDoNothing` is a silent no-op without the matching constraint

An upsert's conflict clause does nothing unless a `UNIQUE`/PK constraint exists on exactly those columns — so "dedup on insert" silently produces duplicate rows on retry.

```typescript
// ❌ .onConflictDoNothing() on (followerId, postId) but the table has only a
//    plain index on followerId → QStash retries insert duplicate feed rows.
// ✅ Add unique("...").on(t.followerId, t.postId); de-dupe existing rows in the
//    migration BEFORE adding the constraint or ADD CONSTRAINT fails.
```

### 15b. Composite index column order must match the query shape

A composite index only serves an `ORDER BY` if the filter columns precede the sort column with nothing in between.

```typescript
// index (creatorId, mediaId, updatedAt) does NOT serve
//   WHERE creatorId=? ORDER BY updatedAt   (mediaId sits between filter & sort)
// ✅ add index (creatorId, updatedAt) for that query
```

### 15c. DESC keyset pagination: `lt()` from a high sentinel, not `gt()`

Pairing `ORDER BY id DESC` with `gt(id, afterId)` seeded from the page's *smallest* id re-returns the same page forever (an infinite scroll loop). See §11f — with DESC, seek *older* (`lt`), and seed the first page with a high sentinel (the route often sends `afterId=0`).

### 15d. Config must have a production-safe default

A `?? "http://localhost:3002"` fallback silently points prod at localhost when an env var is missing.

```typescript
const API_URL = process.env.API_URL ??
  (process.env.NODE_ENV === "production" ? "https://api.eellu.com" : "http://localhost:3002")
```

### 15e. Keep test doubles in sync with production logic

A hand-written test double that re-implements production logic will drift. When you fix the real code, fix the double in the same commit — otherwise the test passes against stale behavior (or fails misleadingly). Prefer exercising the real implementation over re-implementing it in the test.

### 15f. Filter in SQL, not in JS after `LIMIT`

```typescript
// ❌ .limit(10) then results.filter(r => !r.isHidden) → can return < 10 rows
// ✅ push the predicate into the WHERE clause so LIMIT counts only visible rows
```

---

## 16. Boundaries, Layering & Safe Change

Practices from the architecture-improvement work. These are about *where* code lives and *how* you change it safely — the structural complement to §14/§15.

### 16a. Validate and shape request input at the boundary

Don't hand-parse and hand-check request data in every handler (`body.params || body`, `Array.isArray`, length checks). Define a schema and parse through one helper — the handler then receives typed, bounded, sanitized input. This retires an entire class of input bugs (missing-field 500s, unbounded arrays) at one seam.

```typescript
// ❌ Avoid — untyped, repeated, easy to forget a check
const body = await c.req.json();
const { mediaIds } = body.params || body;
if (!Array.isArray(mediaIds)) throw AppError.badRequest("must be an array");
if (mediaIds.length > 500) throw AppError.badRequest("too many");

// ✅ Prefer — one schema, one helper (apps/server/src/lib/validate.ts)
const BatchSchema = z.object({
  mediaIds: z.array(z.coerce.number().int()).max(500, "Too many mediaIds (max 500)"),
});
const { mediaIds } = await parseBody(c, BatchSchema); // typed via z.infer; 400 on failure
```

- Array/string inputs that reach the DB get a `.max(N)` cap (bounds the query).
- Query params are strings → use `z.coerce.number()` etc.
- The helper handles the transport envelope in ONE place (see 16e), so handlers don't.

### 16b. Enforce layering — route → service → repository

Routes call services; services own business logic + authorization; repositories own queries. A route importing a repository is where authorization gets skipped (it's how the audit's IDOR bugs happened). When you lack lint infrastructure, enforce the convention with a **lightweight guard test** and a **shrink-only allowlist** that grandfathers existing violations:

```typescript
// A vitest guard (apps/server/src/routes/layering.test.ts) fails if a route
// imports a *Repository. Existing violators are allowlisted; a second test
// asserts the allowlist has no STALE entries → it can only shrink, never grow.
const ALLOWLIST = new Set([ /* known violators, migrate & remove over time */ ]);
```

This blocks *new* violations immediately while you pay down the old ones incrementally.

### 16c. Return explicit DTOs, never raw DB rows

A route that returns a repository row leaks whatever columns that row has — including internal fields (see §14d). Give each response an explicit `TPublicX` type produced by a service serializer; internal fields simply aren't in the type.

```typescript
// ✅ getPublicUserById strips raw `role`, returns derived booleans
export type TPublicUserProfile = Omit<TUserProfileWithStats, "role"> & {
  isReelCreator: boolean; isAdmin: boolean;
};
```

### 16d. Test behavior at the boundary, and make the harness represent every actor

Integration tests that drive real routes (`app.request(...)`) and assert status/authorization survive refactors — unlike tests coupled to implementation. Crucially, the test harness must be able to represent every actor state you gate on, or you can't test the gate.

```typescript
// The harness injects auth incl. age-gate/ABAC fields, so gating is testable:
createTestApp({ user: createMinorTestUser() })      // → 403 on social surfaces
createTestApp({ user: createUnverifiedTestUser() }) // → 403 (fail-closed, §14b)
createTestApp({ user: createTestUser() })           // verified adult → passes
```

Cover the security-critical behaviors as regressions: auth required, authorization/IDOR, fail-closed gating.

### 16e. Keep boundary changes backward-compatible

Clients you don't deploy in lockstep (mobile binaries, cached web) call old contracts forever. Additive only: add optional fields / new endpoints; never rename, remove, or retype an existing field, or change its meaning. Accept every request shape already in the wild (e.g. both a `{ params: {...} }` envelope and a flat body). Before removing a response field, grep every consumer and migrate them in the same change.

### 16f. Change safely: guardrail → test net → refactor

Sequence risky work so each step is protected by the previous one:
1. Add the **guardrail** (a lint/guard that grandfathers current state) — blocks new debt, zero refactor risk.
2. Add the **behavior test net** for what you're about to touch.
3. **Then** refactor under the net — incrementally, 1–2 units at a time, keeping the suite green.

Don't do a large logic-moving refactor before the net exists.

### 16g. Protective middleware must fail open

A cross-cutting safety layer (rate limiting, quota) must never lock users out when *it* fails. On a dependency error (e.g. Redis down), allow the request and log — degrade to "unprotected," never to "everyone blocked."

```typescript
try { const count = await redis.incr(key); /* ... */ return count <= limit; }
catch (e) { logger.error({ e }, "rate-limit backend down"); return true; } // fail OPEN
```

### 16h. Structured logging over `console.*`

Use the shared logger (`packages/business-logic/src/logger`), not `console.*`, for anything operational. It has levels and redacts secrets/PII (§14g). Pass a context object, not a concatenated string: `logger.info({ userId }, "created")`.

### 16i. Migration discipline

- Keep one **canonical, deployed** migration history; a separate local sandbox history is disposable. Generate for both when you change the schema.
- The generator won't emit everything: hand-edit for `CREATE EXTENSION`, and **de-dupe existing rows before adding a UNIQUE constraint** (or the migration fails on deploy).
- Run the drift check after schema changes; "no schema changes to generate" means schema and migrations agree.

---

## TypeScript Specific

- Strict mode always; never use `any`
- Use `unknown` + type guards for uncertain types
- Prefer `interface` for object shapes, `type` for unions/computed types
- Export types alongside their related functions

```typescript
// ✅ Discriminated union for async state
type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error }
```

---

## Error Handling

Use one custom error class carrying an HTTP `statusCode` + machine-readable `code`, with static factories for the common cases. A single global handler maps `instanceof AppError` to a JSON response; everything else becomes a 500. (This is the canonical `AppError` — in a layered backend it lives in the business-logic package.)

```typescript
export class AppError extends Error {
  public readonly statusCode: number
  public readonly code: string
  public readonly errors?: Record<string, string[]>

  constructor(
    message: string,
    statusCode = 500,
    code = 'INTERNAL_ERROR',
    errors?: Record<string, string[]>,
  ) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
    this.errors = errors
    Error.captureStackTrace(this, this.constructor)
  }

  static badRequest(message: string, errors?: Record<string, string[]>) {
    return new AppError(message, 400, 'BAD_REQUEST', errors)
  }
  static unauthorized(message = 'Unauthorized') {
    return new AppError(message, 401, 'UNAUTHORIZED')
  }
  static forbidden(message = 'Forbidden') {
    return new AppError(message, 403, 'FORBIDDEN')
  }
  static notFound(message = 'Not found') {
    return new AppError(message, 404, 'NOT_FOUND')
  }
  static conflict(message: string) {
    return new AppError(message, 409, 'CONFLICT')
  }
  static internal(message = 'Internal server error') {
    return new AppError(message, 500, 'INTERNAL_ERROR')
  }
}
```

---

## Testing Conventions

- Test files adjacent to source: `UserCard.test.tsx`
- Descriptive test names: `it('returns null when user is not found')`
- Arrange-Act-Assert pattern
- Test behavior, not implementation

```typescript
describe('calculateTotal', () => {
  it('returns 0 for empty array', () => {
    expect(calculateTotal([])).toBe(0)
  })
  
  it('sums all item prices', () => {
    const items = [{ price: 10 }, { price: 20 }]
    expect(calculateTotal(items)).toBe(30)
  })
})
```
