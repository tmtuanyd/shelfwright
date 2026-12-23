# 5. The database settles repeats, and one interface hides who takes the payment

Status: accepted

## Problem

Customers click twice, connections drop after the server has answered, and Stripe may deliver a message twice, late or out of order. The shop must also work with no Stripe account at all.

## Options

1. Disable the button after a click. This helps the eye and protects nothing.
2. Look for an existing order before inserting. Two requests at once both find nothing.
3. Let unique constraints decide, and make every step safe to repeat.

## Choice

Option 3, in `src/server/orders/service.ts`.

- The browser makes one key per cart and total, and keeps it until the order is settled. `orders.idempotency_key` is unique, so of several requests at once one inserts and the others read its row. A hash of the request catches a key reused for a different cart.
- Stripe receives its own key made from the order id, so a repeated start returns the same payment page.
- `payment_events` has the message id as its primary key. An order leaves `awaiting_payment` once, through an update that names that status. A late "expired" cannot undo a payment.
- If the webhook has not come, reading the order asks Stripe and applies the answer the same way.
- `PaymentProvider` has two methods and two versions, Stripe and demo.

Without `DATABASE_URL` the same SQL and the same migrations run in PGlite, which is PostgreSQL compiled to WebAssembly.

## Costs

- The temporary database belongs to one process. On a host with several, an order can be unknown to the next request. The demo checkout then continues from a copy in the browser. A real shop needs `DATABASE_URL`.
- Reading an unpaid Stripe order costs a call to Stripe.
- A paid message with the wrong amount is logged and answered with success, so Stripe does not retry. Someone has to read that log.

## Revisit when

Orders start other work, such as mail or production. That needs an outbox table and a worker.
