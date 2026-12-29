
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from './cors.ts'

// Shared "groupe-spi" project: auth users are shared between group companies.
// Both the caller and the target must be members of company `spi`.
const estMembre = async (client: SupabaseClient, userId: string): Promise<boolean> => {
  const { data, error } = await client.rpc('est_membre', { p_user: userId })
  if (error) throw error
  return data === true
}

const jsonResponse = (body: unknown, status: number) => new Response(JSON.stringify(body), {
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  status
})

Deno.serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { db: { schema: 'spi' } }
    )

    // 0. Caller must be an SPI administrator (app_metadata.admin AND spi member)
    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '')
    const { data: { user: caller }, error: callerError } = await supabase.auth.getUser(token)
    if (callerError || !caller || caller.app_metadata?.admin !== true || !(await estMembre(supabase, caller.id))) {
      return jsonResponse({ error: 'Forbidden' }, 403)
    }

    const { email, isAdmin } = await req.json()

    if (!email) {
      throw new Error('Email is required')
    }

    // 1. Find user by email to get their ID (paginate: the shared auth holds many users)
    const wanted = String(email).trim().toLowerCase()
    let user = null
    for (let page = 1; !user; page++) {
      const { data: { users }, error: listError } = await supabase.auth.admin.listUsers({ page, perPage: 1000 })
      if (listError) throw listError
      user = users.find(u => (u.email || '').toLowerCase() === wanted) ?? null
      if (users.length < 1000) break
    }

    // Never act on a user that does not belong to SPI (same answer as "not found")
    if (!user || !(await estMembre(supabase, user.id))) {
      return jsonResponse({ error: 'User not found' }, 404)
    }

    // 2. Update user metadata using updateUserById as requested
    const { data, error } = await supabase.auth.admin.updateUserById(
      user.id,
      { user_metadata: { admin: isAdmin } }
    )

    if (error) throw error

    return jsonResponse({
      success: true,
      message: `User ${email} admin status set to ${isAdmin}`,
      user: {
        id: data.user.id,
        email: data.user.email,
        metadata: data.user.user_metadata
      }
    }, 200)

  } catch (error) {
    return jsonResponse({ error: error.message }, 400)
  }
})
