(function () {
  'use strict';
  const client = window.BOLEIRO_AUTH;
  if (!client) return;
  const $ = s => document.querySelector(s);
  const button = $('#useSavedDelivery');
  const link = $('#storeAccountLink');
  const label = $('#storeAccountLabel');
  const status = $('#savedDeliveryStatus');
  let currentId = null, request = 0;
  let populated = new Map();
  function clearPrefill() {
    for (const [input, value] of populated) if (input.value === value) input.value = '';
    populated.clear();
  }
  function showUser(user) {
    const changed = currentId !== (user?.id || null);
    if (changed) { clearPrefill(); request++; }
    currentId = user?.id || null;
    if (link) { link.href = user ? 'conta.html' : 'entrar.html'; link.classList.toggle('is-connected', Boolean(user)); link.setAttribute('aria-label',user ? 'Minha conta — conectado' : 'Entrar ou cadastrar'); }
    if (label && (changed || !user || label.textContent === 'Entrar / Cadastrar')) label.textContent = user ? 'Minha conta' : 'Entrar / Cadastrar';
    if (link && changed) link.removeAttribute('title');
    if (button) button.hidden = !user;
    if (status) status.textContent = '';
  }
  async function refresh() {
    const ticket = ++request;
    try {
      const {data,error} = await client.auth.getUser();
      if (ticket !== request) return;
      const user = error ? null : data.user;
      showUser(user);
      if (!user) return;
      const profileTicket = request;
      try {
        const profile = await client.from('customer_profiles').select('display_name').eq('id', user.id).maybeSingle();
        if (profileTicket !== request || currentId !== user.id) return;
        const fullName = profile.error ? '' : String(profile.data?.display_name || '').trim();
        const firstName = fullName.split(/\s+/)[0];
        if (label) label.textContent = firstName ? 'Olá, ' + firstName : 'Minha conta';
        if (link) {
          link.title = fullName || 'Minha conta';
          link.setAttribute('aria-label', fullName ? 'Minha conta de ' + fullName + ' — conectado' : 'Minha conta — conectado');
        }
      } catch { /* Keep the authenticated account link if the profile is unavailable. */ }
    } catch { if(ticket === request) showUser(null); }
  }
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session) { showUser(null); return; }
    setTimeout(refresh, 0);
  });
  window.addEventListener('pageshow', refresh);
  refresh();
  if (button) button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const {data:{user},error:authError} = await client.auth.getUser();
      if (authError || !user || currentId !== user.id) { showUser(null); return; }
      const {data,error} = await client.from('customer_profiles').select('display_name,cpf,postal_code,street,address_number,complement,neighborhood,city,state').eq('id',user.id).maybeSingle();
      if (currentId !== user.id) return;
      if (error) throw error;
      if (!data || !Object.values(data).some(Boolean)) { status.textContent = 'Você ainda não tem dados salvos. Cadastre-os em Minha Conta.'; return; }
      const address = [data.street,data.address_number,data.complement,data.neighborhood].filter(Boolean).join(', ');
      const values = {customerName:data.display_name,cpf:data.cpf?.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/,'$1.$2.$3-$4'),address,city:data.city,state:data.state,cep:data.postal_code?.replace(/^(\d{5})(\d{3})$/,'$1-$2')};
      const form = $('#checkoutForm');
      for (const [name,value] of Object.entries(values)) {
        const input = form.elements.namedItem(name);
        if (input && value) { input.value = value; populated.set(input,value); }
      }
      status.textContent = 'Dados preenchidos. Confira antes de finalizar.';
    } catch { status.textContent = 'Não foi possível carregar seus dados. Tente novamente.'; }
    finally {button.disabled = false;}
  });
})();
