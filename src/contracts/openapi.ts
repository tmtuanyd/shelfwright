import { z } from "zod";
import { errorSchema, orderRequestSchema, orderSchema, placedOrderSchema, quoteRequestSchema, quoteSchema } from "./api";

const json = (schema: z.ZodType, io: "input" | "output") => ({
  "application/json": { schema: z.toJSONSchema(schema, { target: "openapi-3.0", io }) },
});
const reply = (description: string, schema: z.ZodType) => ({ description, content: json(schema, "output") });
const failure = reply("The error format shared by every route", errorSchema);
const orderId = { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } };

/** OpenAPI description built from the schemas the routes validate with, so the two cannot drift. */
export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Shelfwright API",
    version: "1.0.0",
    description: "Prices made-to-measure shelving from a design code and takes orders. Portfolio project: no goods are sold.",
  },
  paths: {
    "/api/quotes": {
      post: {
        summary: "Price a cart",
        requestBody: { required: true, content: json(quoteRequestSchema, "input") },
        responses: { "200": reply("Price for every line, or why it cannot be built", quoteSchema), default: failure },
      },
    },
    "/api/orders": {
      post: {
        summary: "Place an order and start its payment",
        parameters: [
          { name: "Idempotency-Key", in: "header", required: true, description: "One UUID per checkout attempt. Repeats return the same order.", schema: { type: "string", format: "uuid" } },
        ],
        requestBody: { required: true, content: json(orderRequestSchema, "input") },
        responses: {
          "201": reply("Order created", placedOrderSchema),
          "200": reply("This key was used before: the same order again", placedOrderSchema),
          default: failure,
        },
      },
    },
    "/api/orders/{id}": {
      get: { summary: "Read an order", parameters: [orderId], responses: { "200": reply("The order", orderSchema), default: failure } },
    },
    "/api/orders/{id}/demo-payment": {
      post: { summary: "Mark a demo order as paid", parameters: [orderId], responses: { "200": reply("The order", orderSchema), default: failure } },
    },
  },
};
