// Anonymous catalog only. Admin loads its own client and sessionStorage adapter.
(() => {
  let client = null;
  let initError = null;
  const missingMessage = 'Chưa thể kết nối danh mục sản phẩm.';
  try {
    const url = (window.SUPABASE_URL || (typeof SUPABASE_URL !== 'undefined' && SUPABASE_URL) || '').trim();
    const key = (window.SUPABASE_ANON_KEY || (typeof SUPABASE_ANON_KEY !== 'undefined' && SUPABASE_ANON_KEY) || '').trim();
    if (!url || !key || !window.supabase?.createClient || [url,key].some(v=>v.includes('YOUR_SUPABASE'))) {
      throw new Error(missingMessage);
    }
    client = window.supabase.createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  } catch {
    initError = new Error(missingMessage);
    console.warn(missingMessage);
  }
  window.anhMinhSupabase = window.AnhMinhSupabase = {
    client, isConfigured: Boolean(client), isReady: true, missingMessage, initError, bucketName: 'product-images',
  };
})();
