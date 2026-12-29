import { z } from "zod";

// Shared by the register/profile forms (browser) and the API routes (server),
// so both apply exactly the same rules.

export const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
] as const;
export type Gender = (typeof GENDERS)[number]["value"];

/** "+91 98765-43210" → "+919876543210"; keeps one leading + and the digits. */
export const normalizeMobile = (m: string) => {
  const t = m.trim();
  return (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "");
};

export const PASSWORD_RULES = [
  { test: (p: string) => p.length >= 8, label: "At least 8 characters" },
  { test: (p: string) => /[a-z]/.test(p), label: "A lowercase letter" },
  { test: (p: string) => /[A-Z]/.test(p), label: "An uppercase letter" },
  { test: (p: string) => /\d/.test(p), label: "A number" },
  { test: (p: string) => /[^A-Za-z0-9]/.test(p), label: "A symbol, like ! or #" },
];

const fullName = z.string().trim().min(2, "Please enter your full name.").max(80, "That name is too long.");
const mobile = z
  .string()
  .transform(normalizeMobile)
  .refine((m) => /^\+?[0-9]{10,15}$/.test(m), "Enter a valid mobile number with 10 to 15 digits.");
const age = z.coerce
  .number({ message: "Please enter your age." })
  .int("Age must be a whole number.")
  .min(18, "You must be 18 or older to create an account.")
  .max(120, "Please enter a real age.");
const gender = z.enum(["male", "female", "other", "prefer_not_to_say"], { message: "Please choose an option." });
const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);

export const registerInput = z
  .object({
    fullName,
    mobile,
    email,
    age,
    gender,
    password: z.string().max(72, "Use 72 characters or fewer."),
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    const missing = PASSWORD_RULES.filter((r) => !r.test(v.password));
    if (missing.length) ctx.addIssue({ code: "custom", path: ["password"], message: `Password needs: ${missing.map((r) => r.label.toLowerCase()).join(", ")}.` });
    if (v.password !== v.confirmPassword) ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "The passwords don't match." });
  });
export type RegisterInput = z.input<typeof registerInput>;

export const profileInput = z.object({ fullName, mobile, email, age, gender });

export interface Profile {
  id: string;
  full_name: string;
  mobile_number: string;
  email: string;
  age: number;
  gender: Gender;
  role: "customer" | "admin";
  created_at: string;
  updated_at: string;
}

/** Short, readable customer ID from the account UUID, e.g. "CUS-3F9A21C4". */
export const customerCode = (id: string) => `CUS-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

/** First error message per field, for showing under each input. */
export function fieldErrors(issues: z.core.$ZodIssue[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}
