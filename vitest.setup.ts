import { vi } from 'vitest';

// DAOs pull their client from SupabaseConfiguration; tests stub the calls they need.
vi.mock('@digitalaidseattle/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@digitalaidseattle/supabase')>();
  const supabaseClient = {
    auth: {
      signInWithOAuth: vi.fn(),
    },
    from: vi.fn(),
  };
  return {
    ...actual,
    createClient: vi.fn(() => supabaseClient),
    SupabaseConfiguration: {
      getInstance: () => ({ supabaseClient, getSupabaseClient: () => supabaseClient }),
      props: vi.fn(),
    },
  };
});
