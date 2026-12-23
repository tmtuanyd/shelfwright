# Technical tasks

The work, cut into pieces that can be checked on their own. "Done" means every criterion was met by the check named in the last column.

## Frontend

| Task | Goal | Accepted when | Checked by | Status |
| --- | --- | --- | --- | --- |
| FE-1 Parametric model | One description for every view | Sizes add up after any edit; no two boards share space | 4,000 random edits in `domain.test.ts` | Done |
| FE-2 Rules and repairs | Nothing unbuildable is ordered, and the customer knows why | Each limit has a reason; each repair clears its issue and adds no blocker | `domain.test.ts`, and the sagging shelf in `e2e/shop.spec.ts` | Done |
| FE-3 Dragging boards | Change the unit by hand | Works by mouse, touch and arrow keys; stops at limits; one drag is one undo step; Escape cancels | `e2e/shop.spec.ts` for mouse, keys, Escape and undo; touch by a scripted touch drag at 390 px | Done |
| FE-4 Boards in 3D | Convincing wood without downloaded assets | Outside size exact; faces point outward; grain follows the board at real scale | `scene.test.ts`, screenshots | Done |
| FE-5 GPU resources | A long session does not leak | Buffer, texture and program counts return to the start after many edits; no drawing while idle | Counted WebGL calls, see [quality](quality.md#gpu-memory) | Done |
| FE-6 Fast first load | The page is usable before Three.js arrives | Three.js is not in the first load; first load under 190 kB gzip | `npm run check:bundle` in CI | Done |
| FE-7 Failure states | The page survives without 3D | Without WebGL the front view replaces the scene and the shop still works; a damaged link explains itself | `e2e/shop.spec.ts` | Done |
| FE-8 Share links | A design needs no account | Reload and link give the same design; version 1 links stay readable | `domain.test.ts`, `e2e/shop.spec.ts` | Done |
| FE-9 Cut list and GLB | The result is useful outside the page | CSV lists every board; GLB passes the Khronos validator | Unit and browser tests; validator run on three designs | Done |
| FE-10 Themes and small screens | Works in daylight and evening, 390 px and up | Lighthouse accessibility 100 on the front page | Lighthouse, screenshots at 1440 and 390 px | Done |
| FE-11 No graphics card | Dragging stays usable when the processor draws the scene | An edit does not render the reflections again; quality drops only on slow machines and returns on release | `e2e/shop.spec.ts` for the reflections; frame times in [quality](quality.md#without-a-graphics-card); drop and return by a script that read the canvas size | Done |
| FE-12 Other browsers | Same result outside Chromium | Main flow passes in Safari and Firefox | Not run | Open |

## Backend

| Task | Goal | Accepted when | Checked by | Status |
| --- | --- | --- | --- | --- |
| BE-1 Server price | The browser cannot set the price | A total that is not the server's own is refused | `service.test.ts` | Done |
| BE-2 Design validation | Only real designs get in | Unknown versions, names, sizes and sums are refused with a reason | `domain.test.ts`, `service.test.ts` | Done |
| BE-3 Orders once | Clicking twice makes one order | Five equal requests at once give one order; a key reused for another cart is refused | `service.test.ts` on PGlite and on PostgreSQL 19 | Done |
| BE-4 Payment messages | Messages may repeat, come late or be forged | Applied once; late "expired" ignored; wrong amount and bad signature refused | `service.test.ts`, and signed requests to the running server | Done |
| BE-5 Runs without setup | A visitor or reviewer needs no keys | Starts with no variables, with demo payments and a temporary database, and says so | Browser tests run this way | Done |
| BE-6 API contract | One format for requests and errors | Every route checks input with a schema; errors carry a code, a message and a request id | Unit tests, requests with `curl`, `/api/openapi.json` | Done |
| BE-7 Abuse and headers | Reasonable protection for a public demo | Orders limited per visitor; bodies limited; security headers set | `service.test.ts`, `curl`: the 11th order in a minute gets 429 | Done |
| BE-8 Real Stripe account | Test payment from start to finish | A test card pays an order and the webhook marks it paid | Only with a stand-in for Stripe's API | Open |
| BE-9 Hosting | Runs outside this machine | Main flow passes on the public address | All 16 browser tests passed on <https://shelfwright-omega.vercel.app>, 23 December 2026 | Done |

## Left out on purpose

- **Accounts and saved designs.** The link already saves a design. Accounts would add personal data and prove nothing about shelving.
- **An order administration page.** Without staff there is nobody to use it.
- **Delivery, address and tax.** They would have to be invented, and the checkout asks for no personal data.
- **A job queue.** An order starts no other work yet.
