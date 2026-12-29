// Customer accounts are on when the public Supabase URL and anon (publishable) key are set.
// Without them the site keeps working as before: guests book with name + phone.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const accountsEnabled = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
