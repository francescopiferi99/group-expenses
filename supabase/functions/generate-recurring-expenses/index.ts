// Supabase Edge Function: generate-recurring-expenses
// Optional HTTP trigger alternative to pg_cron that invokes the idempotent SQL RPC.
// Deploy via: supabase functions deploy generate-recurring-expenses

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data, error } = await supabase.rpc('process_due_recurring_expenses', {
      _target_group_id: null,
    });

    if (error) throw error;

    return new Response(
      JSON.stringify({ ok: true, generatedCount: data ?? 0, timestamp: new Date().toISOString() }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
