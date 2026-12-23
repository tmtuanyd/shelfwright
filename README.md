# Shelfwright

Design made-to-measure shelving in 3D, see what it costs and why, and order it.

**Live demo: <https://shelfwright-omega.vercel.app>**

![The designer: an oak bookcase in 3D, with rulers for its size and the live price](docs/designer.png)

This is a personal project. The workshop, its price list and its payments are invented for the demonstration: no money moves and no shelving arrives.

## What it does

- Opens on a finished design you can change at once, or one of five other starting points.
- Drag uprights and shelves in the 3D view, or set exact sizes in the panel. Every change can be undone.
- Stops you where the wood would. A shelf that would sag under books, a unit that would tip or a drawer that would jam is explained in plain words, usually with a one-click repair.
- Shows a price made of boards, fronts, finish, fittings and workshop time. The server works it out again before an order.
- Keeps the whole design in the link, so sharing needs no account.
- Gives you the cut list and fittings as CSV, and the unit as a GLB file for other 3D tools.
- Takes orders through Stripe in test mode when a test key is set, and otherwise through a labelled demo checkout that never asks for a card.

![The same unit taken apart in the evening theme](docs/taken-apart.png)

## Run it

Needs Node 22 or newer. No environment variables are required.

```bash
npm install
npm run dev          # http://localhost:4101
```

```bash
npm run lint && npm run typecheck && npm test
npm run build && npm run check:bundle
npx playwright install chromium && npm run test:e2e
```

[.env.example](.env.example) lists the optional variables. With `DATABASE_URL` set, run `npm run db:migrate` once. For Stripe, point a webhook at `/api/webhooks/stripe`. Live Stripe keys are refused.

## How it is built

Next.js, React, TypeScript, Tailwind, React Three Fiber, drei, Zustand, Zod, Drizzle and PostgreSQL.

One plain object, `Design`, describes a unit. Pure functions in `src/domain` turn it into boards, and the 3D view, the rules, the price and the cut list all read those boards. The browser and the server run the same functions, so they cannot disagree. See [the architecture](docs/architecture.md).

## Decisions and what they cost

| Decision | Gain | Cost |
| --- | --- | --- |
| [Sizes always add up to the outside](docs/adr/0001-one-parametric-model.md) | No broken geometry at any moment | One edit changes its neighbours |
| [Limits stop a drag, problems block the order](docs/adr/0002-limits-and-blockers.md) | Free to explore, impossible to order nonsense | Two kinds of rule to explain |
| [The design travels as versioned text](docs/adr/0003-design-code.md) | Links work without a database | Old formats must be read for good |
| [Drag handles are HTML, and 3D draws on demand](docs/adr/0004-handles-and-drawing-on-demand.md) | Works by keyboard and touch, idle page draws nothing | Positions are projected by hand |
| [Repeats are settled by the database](docs/adr/0005-orders-and-payments.md) | A double click or repeated webhook changes nothing | An extra table and a stored key |

Also in the repository: [the work as technical tasks](docs/tasks.md) and [tests, measurements and security](docs/quality.md).

## Known limits

- Without `DATABASE_URL`, orders live in the memory of one server process and vanish when it stops. The browser keeps a copy of its own recent orders.
- Stripe was tested with signed messages and a stand-in for its API, not with a real test account.
- The rules use textbook beam formulas and typical wood values. They are not a structural certificate.
- The 3D view has been checked in Chromium only.

## Inspiration

The [React Three Fiber examples](https://github.com/pmndrs/react-three-fiber) and [drei](https://github.com/pmndrs/drei) for how to build a scene, and [threejs-react-soft-configurator](https://github.com/moizahmad418/threejs-react-soft-configurator) and [varyform-3d-configurator](https://github.com/irina-grigoreva/varyform-3d-configurator) for what a furniture configurator can offer. No code was copied from them.

[MIT licence](LICENSE). Fonts and other assets are listed in [CREDITS.md](CREDITS.md).
