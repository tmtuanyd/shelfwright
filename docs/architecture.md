# Architecture

## Context

A visitor designs a shelving unit in the browser and orders it. The server prices the design again, stores the order and hands the payment to Stripe in test mode, or to the demo checkout when no key is set. There are no accounts. An order page is reached only by its random id.

## Parts

```mermaid
flowchart LR
  subgraph domain["src/domain: pure functions"]
    code["code.ts<br/>design to text and back"]
    design["design.ts, edit.ts, move.ts<br/>the model and its edits"]
    rules["rules.ts<br/>limits and issues"]
    parts["parts.ts<br/>boards and fittings"]
    price["price.ts, cut-list.ts"]
    design --> rules
    design --> parts --> price
    code --> design
  end

  subgraph browser["Browser"]
    store["configurator/store.tsx<br/>history, draft, selection"]
    panel["Inspector, Dock, Starters"]
    scene["scene/<br/>loaded after the page"]
    cart["cart/store.ts<br/>localStorage"]
    checkout["orders/<br/>API client, checkout attempt"]
    panel <--> store
    scene <--> store
    store -- "design code" --> cart --> checkout
  end

  subgraph server["Server"]
    routes["app/api: route handlers"]
    service["orders/service.ts"]
    quote["orders/quote.ts"]
    provider["payments/provider.ts"]
    db[("PostgreSQL, or PGlite<br/>in memory")]
    routes --> service --> quote
    service --> db
    service --> provider
  end

  store -.-> domain
  scene -.-> domain
  quote -.-> domain
  checkout -- "contracts/api.ts" --> routes
  provider --> stripe["Stripe, test mode"]
  provider --> demo["Demo checkout page"]
  stripe -- "signed webhook" --> routes
```

| Folder | Holds | May import |
| --- | --- | --- |
| `src/domain` | Model, edits, rules, boards, price, design code | Nothing outside itself |
| `src/contracts` | Zod schemas of the API, error codes, OpenAPI document | `domain` |
| `src/features/configurator`, `scene`, `cart`, `orders` | The screens and their state | `domain`, `contracts`, `ui` |
| `src/server` | Orders, payments, database, HTTP plumbing | `domain`, `contracts` |
| `src/app` | Routes, which connect the above | All |

These are conventions, not lint rules. The `server-only` package does fail the build if a server module reaches the browser.

## One edit, from pointer to price

1. `Handles.tsx` turns the pointer position into millimetres on the front of the unit.
2. `moveBoard` in `move.ts` returns the new design and, when it had to stop, the limit that stopped it.
3. The store keeps the result as `draft`. The scene, the panel, the rules and the price all read the draft.
4. `buildUnit` turns the design into boards. Only boards whose size changed get new geometry.
5. On release the draft becomes one undo step, and `use-page-sync.ts` writes the design code into the address.

## One order

1. The cart page asks `POST /api/quotes` for prices. The browser's own total is never trusted.
2. `POST /api/orders` carries an `Idempotency-Key`, the design codes, and the total the customer saw.
3. The service decodes each design, runs the rules, prices it, and refuses if anything is unbuildable or the total differs.
4. One transaction writes the order and its lines, with the design code and price breakdown frozen.
5. The payment provider returns an address to continue at: a Stripe page or the demo checkout.
6. A signed webhook reports the payment. If it is late, reading the order asks Stripe directly.

## Where state lives

| State | Owner |
| --- | --- |
| The design being edited, undo history, selection | A Zustand store per configurator |
| The design being shared | The address |
| The cart | `localStorage`, checked when read, followed across tabs |
| The current checkout attempt and its key | `sessionStorage` |
| Prices that count, orders, payment messages, rate limits | The database |

## Choosing real or demo services

`src/server/app.ts` is the only place that chooses between real and demo services. Route handlers and services receive a database and a `PaymentProvider` and do not know which kind they have. `GET /api/health` reports both choices.

The API describes itself at `/api/openapi.json`, generated from the same Zod schemas that check the requests.
