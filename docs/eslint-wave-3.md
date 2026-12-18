# ESLint Wave 3 — Proposed `codeQuality` Rule Updates

This document summarizes the **12 newly added rules** and **1 tuned rule** proposed in `@upfluence/w-conf` (branch `feat/eslint-wave-3`, [src/eslint/index.mjs](../src/eslint/index.mjs)).

## Why Wave 3?

These rules come directly from recurring manual cleanups seen across Upfluence Ember codebases:

- Flattening deeply nested `if` blocks and standardizing guard-clause style
- Catching overly dense boolean expressions and functions before they become hard to maintain
- Simplifying redundant ternaries, boolean `if`/`else` returns, and loop/array boilerplate
- Avoiding confusing parameter reassignments and multi-variable declarations

**Zero new dependencies** are introduced — every rule is already bundled in `@upfluence/w-conf` (`eslint`, `eslint-plugin-unicorn`, and `eslint-plugin-sonarjs`). Of the 13 rules, **9 are auto-fixable** via `eslint --fix` and **4 are structural/safety guardrails** that guide cleaner code during development and review.

---

## At a Glance

| Rule                                                                                                                                                                    | Change    | Config                                                        | Auto-fix              | Focus                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------- | --------------------- | -------------------------- |
| [`unicorn/prefer-early-return`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v79.0.0/docs/rules/prefer-early-return.md)                                   | **Tuned** | `['error', { maximumStatements: 1, checkShortBodies: true }]` | Yes                   | Control flow & nesting     |
| [`unicorn/no-lonely-if`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v79.0.0/docs/rules/no-lonely-if.md)                                                 | **Added** | `'error'`                                                     | Yes                   | Control flow & nesting     |
| [`max-depth`](https://eslint.org/docs/latest/rules/max-depth)                                                                                                           | **Added** | `'error'` _(max `4`)_                                         | No                    | Control flow & nesting     |
| [`sonarjs/cognitive-complexity`](https://sonarsource.github.io/rspec/#/rspec/S3776/javascript)                                                                          | **Added** | `'error'` _(max `15`)_                                        | No                    | Complexity guardrails      |
| [`sonarjs/expression-complexity`](https://sonarsource.github.io/rspec/#/rspec/S1067/javascript)                                                                         | **Added** | `'error'` _(max `3`)_                                         | No                    | Complexity guardrails      |
| [`unicorn/prefer-boolean-return`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v79.0.0/docs/rules/prefer-boolean-return.md)                               | **Added** | `'error'`                                                     | Yes                   | Conditionals & expressions |
| [`unicorn/prefer-logical-operator-over-ternary`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v79.0.0/docs/rules/prefer-logical-operator-over-ternary.md) | **Added** | `'error'`                                                     | Yes _(+ suggestions)_ | Conditionals & expressions |
| [`unicorn/prefer-minimal-ternary`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v79.0.0/docs/rules/prefer-minimal-ternary.md)                             | **Added** | `'error'`                                                     | Yes _(+ suggestions)_ | Conditionals & expressions |
| [`no-param-reassign`](https://eslint.org/docs/latest/rules/no-param-reassign)                                                                                           | **Added** | `'error'` _(`props: false`)_                                  | No                    | Mutations & declarations   |
| [`one-var`](https://eslint.org/docs/latest/rules/one-var)                                                                                                               | **Added** | `['error', 'never']`                                          | Yes                   | Mutations & declarations   |
| [`unicorn/no-for-loop`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v79.0.0/docs/rules/no-for-loop.md)                                                   | **Added** | `'error'`                                                     | Yes                   | Iteration & collections    |
| [`unicorn/prefer-includes`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v79.0.0/docs/rules/prefer-includes.md)                                           | **Added** | `'error'`                                                     | Yes _(+ suggestions)_ | Iteration & collections    |
| [`unicorn/no-useless-spread`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v79.0.0/docs/rules/no-useless-spread.md)                                       | **Added** | `'error'`                                                     | Yes _(+ suggestions)_ | Iteration & collections    |

---

## 1. Control Flow & Nesting

### `unicorn/prefer-early-return` _(Tuned)_

- **Config:** `['error', { maximumStatements: 1, checkShortBodies: true }]` _(previously `'error'`, which defaulted to `{ maximumStatements: 1, checkShortBodies: false }`)_
- **Auto-fix:** Yes
- **Scope note:** Remains `'off'` in QUnit test files (`qunitTests`) so it does not conflict with `qunit/no-early-return`.

**What changed & why:**
Previously, bodies with 2+ statements had to use an early return, while 1-statement bodies could be written either way (`if (!x) return; doWork();` or `if (x) doWork();`). Enabling `checkShortBodies: true` makes the style symmetric:

- **2+ statements** → guard clause with early return (keeps the happy path unindented)
- **1 statement** → direct conditional wrapper (avoids noisy `if (!x) return;` boilerplate around a single line)

```js
// ❌ Before (multi-statement body wrapped in if)
function saveProfile(profile) {
  if (profile.isValid) {
    profile.normalize();
    return api.save(profile);
  }
}

// ✅ After (early return)
function saveProfile(profile) {
  if (!profile.isValid) return;

  profile.normalize();
  return api.save(profile);
}
```

```js
// ❌ Before (single statement preceded by early return — now caught by checkShortBodies: true)
function notifyIfReady(user) {
  if (!user.isReady) return;
  toast.info('Ready!');
}

// ✅ After (concise single-statement conditional)
function notifyIfReady(user) {
  if (user.isReady) toast.info('Ready!');
}
```

**Benefits:** Consistent guard-clause convention across the codebase — flat multi-step logic without verbose guard clauses for one-liners.

---

### `unicorn/no-lonely-if` _(Added)_

- **Config:** `'error'`
- **Auto-fix:** Yes

**Use case:**
Complements ESLint's core `no-lonely-if` (already enabled for `else { if (...) }`). `unicorn/no-lonely-if` catches nested `if` blocks with no `else` that can be merged into a single `&&` condition.

```js
// ❌ Before
if (campaign.isActive) {
  if (campaign.hasBudget) {
    launch(campaign);
  }
}

// ✅ After
if (campaign.isActive && campaign.hasBudget) {
  launch(campaign);
}
```

**Benefits:** Removes an unnecessary indentation level and makes combined preconditions obvious at a glance.

---

### `max-depth` _(Added)_

- **Config:** `'error'` _(default maximum block nesting depth: `4`)_
- **Auto-fix:** No

**Use case:**
Flags functions where `if` / `for` / `while` / `switch` / `try` blocks are nested deeper than 4 levels.

```js
// ❌ Before (depth 5)
function processOrders(orders) {
  for (const order of orders) {
    if (order.isPaid) {
      for (const item of order.items) {
        if (item.requiresShipping) {
          if (!item.shippedAt) {
            scheduleShipment(item);
          }
        }
      }
    }
  }
}

// ✅ After (guard clauses + helper extraction)
function processOrders(orders) {
  for (const order of orders) {
    if (!order.isPaid) continue;
    schedulePendingShipments(order.items);
  }
}
```

**Benefits:** Acts as a hard cap against "arrow code" (deeply indented pyramids), naturally encouraging guard clauses and small helpers.

---

## 2. Complexity Guardrails

### `sonarjs/cognitive-complexity` _(Added)_

- **Config:** `'error'` _(default threshold: `15`)_
- **Auto-fix:** No

**Use case:**
Measures how hard a function is for a human to read, penalizing **nesting** and **control-flow jumps** (unlike classic cyclomatic complexity, a flat `switch` statement barely adds cost, while nested `if`/`for`/callbacks add up quickly).

```js
// ❌ Before (high cognitive complexity: nested loops, conditions, and fallbacks in one function)
function buildExportRows(influencers, filters) {
  const rows = [];
  for (const inf of influencers) {
    if (inf.archived && !filters.includeArchived) continue;
    for (const channel of inf.channels) {
      if (filters.network && channel.network !== filters.network) continue;
      if (channel.followers >= filters.minFollowers) {
        if (channel.email || filters.allowNoEmail) {
          rows.push(formatRow(inf, channel));
        }
      }
    }
  }
  return rows;
}

// ✅ After (split into focused, readable predicates)
function matchesChannel(channel, filters) {
  if (filters.network && channel.network !== filters.network) return false;
  if (channel.followers < filters.minFollowers) return false;
  return Boolean(channel.email || filters.allowNoEmail);
}

function buildExportRows(influencers, filters) {
  return influencers
    .filter((inf) => !inf.archived || filters.includeArchived)
    .flatMap((inf) =>
      inf.channels.filter((channel) => matchesChannel(channel, filters)).map((channel) => formatRow(inf, channel))
    );
}
```

**Benefits:** Prevents "god functions" from growing silently over time, makes PR reviews faster, and produces smaller units that are easier to test.

---

### `sonarjs/expression-complexity` _(Added)_

- **Config:** `'error'` _(default maximum: `3` boolean/conditional operators per expression)_
- **Auto-fix:** No

**Use case:**
Flags dense inline boolean or ternary expressions with more than 3 logical operators (`&&`, `||`, `??`, `?:`).

```js
// ❌ Before (5 logical operators in one condition)
if (
  user.isAdmin ||
  (user.isManager && campaign.teamId === user.teamId && !campaign.isLocked) ||
  campaign.ownerId === user.id
) {
  allowEdit();
}

// ✅ After (self-documenting intermediate booleans)
const isTeamManager = user.isManager && campaign.teamId === user.teamId && !campaign.isLocked;
const isOwner = campaign.ownerId === user.id;

if (user.isAdmin || isTeamManager || isOwner) {
  allowEdit();
}
```

**Benefits:** Forces complex business rules to be named clearly, reducing operator-precedence bugs and making conditions self-documenting.

---

## 3. Conditionals & Expressions

### `unicorn/prefer-boolean-return` _(Added)_

- **Config:** `'error'`
- **Auto-fix:** Yes

**Use case:**
Simplifies `if (condition) { return true; } return false;` (and the inverted form) into a direct boolean return.

```js
// ❌ Before
function canPublish(post) {
  if (post.title && post.body) {
    return true;
  }
  return false;
}

// ✅ After
function canPublish(post) {
  return Boolean(post.title && post.body);
}
```

**Benefits:** Eliminates redundant branching boilerplate in predicates and Ember getters.

---

### `unicorn/prefer-logical-operator-over-ternary` _(Added)_

- **Config:** `'error'`
- **Auto-fix:** Yes _(plus suggestions where semantics could differ, e.g. `||` vs `??`)_
- **Interaction note:** ESLint's core `no-unneeded-ternary` is intentionally kept at its default (`{ defaultAssignment: true }`) so `a ? a : b` is reported once by this rule rather than twice.

**Use case:**
Replaces ternaries that repeat the condition or negate it unnecessarily with `||`, `&&`, or `??`.

```js
// ❌ Before
const label = customLabel ? customLabel : defaultLabel;
const name = user.name !== undefined && user.name !== null ? user.name : 'Anonymous';
const isEnabled = !isDisabled ? hasAccess : false;

// ✅ After
const label = customLabel || defaultLabel;
const name = user.name ?? 'Anonymous';
const isEnabled = !isDisabled && hasAccess;
```

**Benefits:** Shorter, more idiomatic JavaScript that avoids repeating sub-expressions (which can also avoid evaluating a getter or call twice).

---

### `unicorn/prefer-minimal-ternary` _(Added)_

- **Config:** `'error'` _(default `{ checkVaryingBase: false, checkComputedMemberAccess: false }`)_
- **Auto-fix:** Yes _(plus suggestions for object expressions)_

**Use case:**
Moves a ternary inward to only wrap the part of an expression that actually varies between the two branches.

```js
// ❌ Before
const items = isAdmin ? [baseItem, adminItem] : [baseItem, guestItem];
const params = isAscending ? { sort: 'asc', page: 1 } : { sort: 'desc', page: 1 };
const url = isProduction ? buildUrl('prod', id) : buildUrl('staging', id);

// ✅ After
const items = [baseItem, isAdmin ? adminItem : guestItem];
const params = { sort: isAscending ? 'asc' : 'desc', page: 1 };
const url = buildUrl(isProduction ? 'prod' : 'staging', id);
```

**Benefits:** Highlights the exact difference between branches at a glance and stops duplicated arguments/properties from drifting out of sync.

---

## 4. Mutations & Declarations

### `no-param-reassign` _(Added)_

- **Config:** `'error'` _(default `{ props: false }`)_
- **Auto-fix:** No

**Use case:**
Prevents overwriting a function parameter variable directly inside the function body. Because `props` stays `false`, mutating properties on an object parameter (e.g. Ember models, records, or `reduce` accumulators) remains allowed.

```js
// ❌ Before
function formatQuery(query, limit) {
  query = query.trim().toLowerCase();
  limit = limit ?? 25;
  return { query, limit };
}

// ✅ After
function formatQuery(rawQuery, limit = 25) {
  const query = rawQuery.trim().toLowerCase();
  return { query, limit };
}
```

**Benefits:** Preserves the original caller inputs throughout the function, makes debugging stack traces/values predictable, and encourages default parameters and `const`.

---

### `one-var` _(Added)_

- **Config:** `['error', 'never']`
- **Auto-fix:** Yes

**Use case:**
Requires each variable declaration to have its own `const`/`let` keyword instead of comma-separated declarations.

```js
// ❌ Before
let firstName = user.firstName,
  lastName = user.lastName,
  fullName;

// ✅ After
const firstName = user.firstName;
const lastName = user.lastName;
let fullName;
```

**Benefits:** Cleaner git diffs when adding/removing variables, lets `prefer-const` narrow individual bindings cleanly, and eliminates comma-vs-semicolon typo bugs.

---

## 5. Iteration & Collections

### `unicorn/no-for-loop` _(Added)_

- **Config:** `'error'`
- **Auto-fix:** Yes

**Use case:**
Replaces classic index-based `for (let i = 0; i < arr.length; i++)` loops with `for...of` (using `arr.entries()` when the index is also needed). Non-trivial loops — such as reverse iteration, custom step sizes, mutating `arr[i]`, or mutating `i` — are left untouched.

> **Why `unicorn/no-for-loop` over `@typescript-eslint/prefer-for-of`?**
> `unicorn/no-for-loop` is **auto-fixable**, works identically on both `.js` and `.ts` files without requiring type-aware linting (`projectService`), and handles indexed reads via `.entries()`.

```js
// ❌ Before
for (let i = 0; i < items.length; i++) {
  const item = items[i];
  process(item);
}

// ✅ After
for (const item of items) {
  process(item);
}
```

```js
// ❌ Before (when index is also used)
for (let i = 0; i < items.length; i++) {
  log(i, items[i]);
}

// ✅ After
for (const [index, item] of items.entries()) {
  log(index, item);
}
```

**Benefits:** Eliminates off-by-one boundary errors (`<=` vs `<`), removes boilerplate index variables, and reads cleanly.

---

### `unicorn/prefer-includes` _(Added)_

- **Config:** `'error'`
- **Auto-fix:** Yes _(plus suggestions in edge cases)_

**Use case:**
Replaces `.indexOf(x) !== -1`, `.indexOf(x) >= 0`, `.lastIndexOf(x) === -1`, and `.some(item => item === x)` with `.includes(x)`.

```js
// ❌ Before
if (roles.indexOf('admin') !== -1) { ... }
if (status.indexOf('error') === -1) { ... }
if (ids.some((id) => id === targetId)) { ... }

// ✅ After
if (roles.includes('admin')) { ... }
if (!status.includes('error')) { ... }
if (ids.includes(targetId)) { ... }
```

**Benefits:** Expresses intent directly ("contains" instead of "position is not `-1`") and handles `NaN` correctly on arrays.

---

### `unicorn/no-useless-spread` _(Added)_

- **Config:** `'error'`
- **Auto-fix:** Yes _(plus suggestions where applicable)_

**Use case:**
Catches unnecessary spread syntax (`...`) that allocates an intermediate array or object for no reason — e.g. inside `new Set([...arr])`, `Promise.all([...promises])`, `for (const x of [...arr])`, or spreading an already-fresh array literal `[...[a, b]]`.

```js
// ❌ Before
const uniqueIds = new Set([...ids]);
const results = await Promise.all([...requests]);
for (const item of [...items]) {
  handle(item);
}
const combined = [...[first, second], third];

// ✅ After
const uniqueIds = new Set(ids);
const results = await Promise.all(requests);
for (const item of items) {
  handle(item);
}
const combined = [first, second, third];
```

**Benefits:** Removes visual noise and avoids pointless intermediate array/object allocations.

---

## Rollout & Team Discussion Notes

1. **Low-friction migration for 9 of the 13 rules:**
   Running `eslint --fix` automatically resolves violations for `unicorn/prefer-early-return`, `unicorn/no-lonely-if`, `unicorn/prefer-boolean-return`, `unicorn/prefer-logical-operator-over-ternary`, `unicorn/prefer-minimal-ternary`, `one-var`, `unicorn/no-for-loop`, `unicorn/prefer-includes`, and `unicorn/no-useless-spread`.
2. **Manual refactoring rules (`max-depth`, `sonarjs/cognitive-complexity`, `sonarjs/expression-complexity`, `no-param-reassign`):**
   These 4 rules cannot be auto-fixed because the right fix is choosing a meaningful helper name, guard clause, or local `const`. If a consumer repository has legacy hotspots, we can either refactor them in a dedicated PR or temporarily warn/suppress legacy files while enforcing errors on new code.
3. **Threshold tuning is open for feedback:**
   The initial defaults (`max-depth: 4`, `sonarjs/cognitive-complexity: 15`, `sonarjs/expression-complexity: 3`) are standard ESLint/SonarJS defaults. We can test them against representative Upfluence apps (e.g. `ember-influencer`) before releasing `w-conf` to verify signal-to-noise ratio.
