
import { corsHeaders } from "./cors.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send";

Deno.serve(async (req) => {
  // Handle CORS preflight request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { db: { schema: 'spi' } }
    );

    const { name, email, phone, message, subject } = await req.json();

    // 1. Validate input
    if (!email || !message) {
      throw new Error("Email and message are required");
    }

    // 2. Save to database
    const { data: submission, error: dbError } = await supabaseClient
      .from('contact_submissions')
      .insert([
        { name, email, phone, message, subject, status: 'new' }
      ])
      .select()
      .single();

    if (dbError) {
      console.error("Database error:", dbError);
      // We continue even if DB fails? No, usually we want to stop.
      // But let's try to send email anyway if DB fails? Better to fail.
      throw new Error("Failed to save submission");
    }

    // 3. Send Email via SendGrid
    const SENDGRID_API_KEY = Deno.env.get('SENDGRID_API_KEY');
    
    if (SENDGRID_API_KEY) {
      const emailData = {
        personalizations: [
          {
            to: [{ email: "olympeconsultingcg@gmail.com" }], // Configurable admin email
            subject: `New Contact: ${subject || 'No Subject'}`,
          },
        ],
        from: { email: "no-reply@vision-groupe.com" }, // Needs to be a verified sender in SendGrid
        content: [
          {
            type: "text/plain",
            value: `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\nMessage: ${message}`,
          },
        ],
      };

      const emailResponse = await fetch(SENDGRID_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SENDGRID_API_KEY}`,
        },
        body: JSON.stringify(emailData),
      });

      if (!emailResponse.ok) {
        console.error("SendGrid error:", await emailResponse.text());
        // We don't fail the whole request if email fails, but we log it
      }
    } else {
        console.log("SendGrid API Key missing - skipping email send");
    }

    return new Response(
      JSON.stringify({ success: true, message: "Submission received", id: submission.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
