# Quality

## Tests

| Level | What it protects | Where |
| --- | --- | --- |
| Unit | Sums after 4,000 random edits, overlaps, repairs, price, design code, history | `src/domain/domain.test.ts` |
| Unit | Panel geometry, door movement, seamless wood grain | `src/features/scene/scene.test.ts` |
| Integration | Orders, repeats, payment messages, rate limit, against a real PostgreSQL engine | `src/server/orders/service.test.ts` |
| Browser | Design, drag, keyboard, reflections not rendered twice, share, order, repair, damaged link, no WebGL, downloads, at two screen sizes | `e2e/shop.spec.ts` |

The rules and the price get the most tests because a mistake there costs money or safety. The look of the scene has no automated test. It was checked by eye on screenshots, since comparing pixels breaks on every graphics driver.

The integration tests use PGlite by default. PGlite handles one query at a time, so CI repeats them on a PostgreSQL server where two connections can really race. They also passed locally on PostgreSQL 19.

## Performance

Measured on one Apple Silicon Mac against a local production build. Lighthouse with its simulated phone and slow connection, three runs each, in Chrome with the real graphics card.

| Front page, mobile | Wood painted on the main thread | Wood painted in a worker | Zod out of the first load |
| --- | --- | --- | --- |
| Performance score | 69 to 71 | 97 to 99 | 99 |
| Total blocking time | 2,820 to 2,920 ms | 140 to 200 ms | 110 to 130 ms |

The final build had a largest contentful paint of 0.8 s and no layout shift. Accessibility, best practices and SEO scored 100. The cart page scored 96 for performance, with a largest paint of 2.9 s.

These are laboratory numbers from a local server. They say nothing about a real network or an old phone. With software rendering, as in many CI machines, the same page scored 69.

**First load.** 181.9 kB of JavaScript (gzip), against a budget of 190 kB that CI enforces. Three.js, about 290 kB more, arrives after the page is usable. Keeping Zod out of the cart store saved about 17 kB.

**Rules.** A design with 83 issues took 88 ms to check, which is felt while dragging. It takes 8 ms since repairs are worked out only when needed.

### Without a graphics card

The first CI run timed out while dragging. It has no graphics card, so its Chrome draws WebGL with the processor (SwiftShader). A visitor on a virtual desktop, or with a very weak graphics card, can meet the same slowness.

Counting WebGL calls during a drag showed the cause. The reflections of the studio, about 66 draw calls into small textures, were rendered again on every frame, although nothing in them had changed. drei does this whenever its children are new objects. Halving the resolution or switching off shadows had made no real difference until this was fixed.

Now the reflections are rendered once per theme. A machine that still proves slow draws at half sharpness with still shadows while something is dragged.

| 20 pointer moves with an upright, SwiftShader | Before | After |
| --- | --- | --- |
| 1440 px, all cores | 3.3 to 3.9 s | 1.0 to 1.3 s |
| 390 px, all cores | 2.9 to 3.4 s | 0.7 to 0.9 s |
| 1440 px, four slow cores | 34 to 46 s | 6 to 11 s |
| 390 px, four slow cores | 27 to 34 s | 8 to 10 s |

The median frame at 1440 px went from about 200 ms to 26 to 43 ms on all cores, and from about 2 s to about 0.3 s on the slow ones. Measured on an Apple M4 Pro, four or five runs each, alternating the two builds while other work was running. `taskpolicy -b` held Chrome to the four efficiency cores, to come close to a CI machine. Chrome's own processor throttling was no use here, because it does not slow the process that draws. With the real graphics card a frame took 17 ms before and after, and quality never dropped.

Dragging on the slow cores works but is still not smooth. In CI the browser tests run one at a time, and the phone is drawn at a pixel density of 1.

### GPU memory

WebGL create and delete calls were counted in the browser on a real graphics card.

| Moment | Buffers | Textures | Programs |
| --- | --- | --- | --- |
| After loading | 258 | 12 | 15 |
| After 60 width edits, 20 material changes and 12 new starting designs | 258 | 12 | 15 |

No draw calls happened in three idle seconds. Leaving the page freed every buffer.

### Model files

GLB files of three designs passed the Khronos glTF validator with no errors or warnings. Wood textures make up most of their size: 3.6 MB in oak, 0.05 MB in painted MDF.

## Security

| Threat | Answer |
| --- | --- |
| A visitor sends a lower price | The server prices the design itself and refuses a different total |
| A crafted link or request | Length, characters, names, ranges and sums are checked. Bodies over 32 kB are refused |
| A forged payment message | Stripe's signature is checked, and the amount and currency must match the order |
| The same message or request again | Unique keys in the database |
| Someone opens another person's order | Order ids are random UUIDs, and orders hold no name, address or email. Whoever has the link can read the order |
| Floods of orders | Ten per minute per address. The address is stored only as a hash |
| Script injection | React escapes text, no visitor text becomes HTML, and a content security policy limits sources |
| Real money taken by mistake | Live Stripe keys are treated as no key |

Two weak points are known. The policy allows inline scripts, because Next.js needs them on static pages. The hash of an address can be reversed by trying all addresses, so it hides them from a glance and not from an attacker with the database. Old counters are deleted when new ones start.

The rate limit trusts `x-real-ip`, which is safe behind a host that sets it, such as Vercel. A server open to the internet must have a proxy that overwrites it. Quotes and preview images are not limited.

## Known limits

- Not tested in Safari or Firefox, or on a physical phone.
- Not tested with a real Stripe account. A stand-in answered the API calls; signatures used Stripe's own library.
- The public demo runs on Vercel with a Neon database. Migrations are applied by hand with `npm run db:migrate`.
- Without `DATABASE_URL`, a host that runs several processes gives each its own orders. The demo checkout then continues from the copy in the browser, but the order cannot be opened on another device.
- React Three Fiber 9 logs a deprecation warning about `THREE.Clock`.
