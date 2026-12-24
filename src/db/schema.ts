import {
  pgTable,
  text,
  uuid,
  jsonb,
  timestamp,
  integer,
  bigint,
} from "drizzle-orm/pg-core";
import type { Board } from "@/lib/board";
import type { Shop, Product, Review, Order, Plan, rule } from "@/lib/market";

// Existing Jam-Life community tables.
export const boards = pgTable("jam_boards", {
  id: uuid().primaryKey().defaultRandom(),
  owner: text().notNull().unique(),
  data: jsonb().$type<Board>().notNull(),
  expires: timestamp().notNull(),
});
export const comments = pgTable("jam_comments", {
  id: uuid().primaryKey().defaultRandom(),
  shop: text().notNull(),
  body: text().notNull(),
  stars: integer().notNull(),
  created: timestamp().notNull().defaultNow(),
});

// Commerce schema used by the ZIP storefront; kept alongside the existing app tables.
const id = () => text("id").primaryKey();
const time = () => bigint("time", { mode: "number" }).notNull();
export const users = pgTable("members", {
  id: id(),
  password: text().notNull(),
  role: text().notNull(),
  addresses: jsonb().$type<string[]>().notNull(),
  game: jsonb().$type<{ deck: number[]; open: number[]; found: number[]; last: number; day: string }>(),
});
export const sessions = pgTable("sessions", {
  id: id(), user: text().notNull(), time: time(),
});
export const stores = pgTable("stores", {
  id: id(), owner: text().notNull().unique(), data: jsonb().$type<Shop>().notNull(),
});
export const catalog = pgTable("catalog", {
  id: id(), shop: text().notNull(), data: jsonb().$type<Product>().notNull(),
});
export const orders = pgTable("orders", {
  id: id(), customer: text().notNull(), shop: text().notNull(), data: jsonb().$type<Order>().notNull(),
});
export const reviews = pgTable("reviews", {
  id: id(), data: jsonb().$type<Review>().notNull(),
});
export const events = pgTable("events", {
  id: id(), actor: text().notNull(), user: text().notNull(), shop: text().notNull(),
  message: text().notNull(), time: time(), coins: integer().notNull(),
});
export const config = pgTable("settings", {
  id: id(), plans: jsonb().$type<Plan[]>().notNull(), rules: jsonb().$type<typeof rule>().notNull(),
});
