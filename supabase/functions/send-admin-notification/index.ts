
import { corsHeaders } from "./cors.ts";

const SENDGRID_API_URL = "https://api.sendgrid.com/v3/mail/send";

// This function is intended to be called by a Database Webhook 
// OR invoked manually if preferred. 
// Payload expected: { record: { ... } } (Supabase Webhook format)
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    const record = payload.record || payload; // Handle both webhook and direct call

    if (!record || !record.email) {
      throw new Error("Invalid payload: missing record data");
    }

    const SENDGRID_API_KEY = Deno.env.get('SENDGRID_API_KEY');
    if (!SENDGRID_API_KEY) {
      throw new Error("Missing SENDGRID_API_KEY");
    }

    const emailData = {
      personalizations: [
        {
          to: [{ email: "olympeconsultingcg@gmail.com" }],
          subject: `New Submission Alert: ${record.subject || 'Contact Form'}`,
        },
      ],
      from: { email: "alerts@vision-groupe.com" },
      content: [
        {
          type: "text/plain",
          value: `New contact submission received!\n\nName: ${record.name}\nEmail: ${record.email}\nPhone: ${record.phone}\nMessage: ${record.message}\n\nTime: ${new Date().toISOString()}`,
        },
      ],
    };

    const response = await fetch(SENDGRID_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
      },
      body: JSON.stringify(emailData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`SendGrid API Error: ${errorText}`);
    }

    return new Response(
      JSON.stringify({ success: true, message: "Notification sent" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
