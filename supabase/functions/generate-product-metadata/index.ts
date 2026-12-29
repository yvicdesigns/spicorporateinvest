
import { corsHeaders } from "./cors.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const productId = url.searchParams.get('product_id');

    if (!productId) {
      return new Response(JSON.stringify({ error: 'product_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { db: { schema: 'spi' } }
    );

    const { data: product, error } = await supabaseClient
      .from('products')
      .select('*')
      .eq('id', productId)
      .single();

    if (error || !product) {
      return new Response(JSON.stringify({
        'og:title': 'Produit introuvable | Groupe SPI',
        'og:description': 'Découvrez nos produits et services exclusifs.',
        'og:type': 'website',
        'og:url': 'https://spicorpinvest.com',
      }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const getAbsoluteUrl = (imgUrl) => {
      if (!imgUrl) return 'https://spicorpinvest.com/default-share.jpg';
      if (imgUrl.startsWith('http')) return imgUrl;
      return `https://spicorpinvest.com${imgUrl.startsWith('/') ? '' : '/'}${imgUrl}`;
    };

    const metadata = {
      'og:title': `${product.name} | Groupe SPI`,
      'og:description': product.description ? product.description.substring(0, 157) + '...' : 'Découvrez ce produit sur Groupe SPI.',
      'og:image': getAbsoluteUrl(product.image_url),
      'og:price:amount': product.price ? product.price.toString() : '0',
      'og:price:currency': 'XAF',
      'og:type': 'product',
      'og:url': `https://spicorpinvest.com/shop/${product.id}`,
      'twitter:card': 'summary_large_image',
      'twitter:title': `${product.name} | Groupe SPI`,
      'twitter:description': product.description ? product.description.substring(0, 157) + '...' : 'Découvrez ce produit sur Groupe SPI.',
      'twitter:image': getAbsoluteUrl(product.image_url)
    };

    return new Response(JSON.stringify(metadata), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
