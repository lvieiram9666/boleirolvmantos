/* Supabase Auth: apenas URL e chave publicável; nunca usar secret/service_role aqui. */
(function () {
  'use strict';
  const url = 'https://gmmnfmaoyidnwxeknwvl.supabase.co';
  const key = 'sb_publishable_yVpBVqRzdKe4sepZ_2KqLA_vhzftTMb';
  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('Biblioteca Supabase indisponível.');
    return;
  }
  window.BOLEIRO_AUTH = window.supabase.createClient(url, key, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
  });
})();
