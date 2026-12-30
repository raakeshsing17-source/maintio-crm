import { z } from "zod";

export const optionalString = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? undefined : value))
  .optional();

const dateInput = z.preprocess((value) => {
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") return new Date(value);
  return value;
}, z.date());

export const optionalDate = dateInput.optional();

export const requiredDate = dateInput;

export const booleanQuery = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .optional();
