(function () {
  'use strict';
  const client = window.BOLEIRO_AUTH;
  const $ = (selector) => document.querySelector(selector);
  const status = $('#authStatus');
  const form = $('#authForm');
  const account = $('#accountContent');
  const publicUrl = new URL('./', window.location.href).href;

  function message(text, error) {
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('is-error', Boolean(error));
  }
  function showAccount(user) {
    if (!account) return;
    $('#accountEmail').textContent = user.email || 'Conta autenticada';
    account.hidden = false;
    const formName = $('#profileForm');
    if (formName) formName.hidden = true;
  }
  function redirectAccount() {
    const target = new URL('conta.html', window.location.href);
    window.location.replace(target.href);
  }
  function redirectLogin() {
    const target = new URL('entrar.html', window.location.href);
    target.searchParams.set('next', 'conta.html');
    window.location.replace(target.href);
  }
  function friendlyError(error) {
    const code = error && error.code;
    if (code === 'invalid_credentials') return 'E-mail ou senha incorretos.';
    if (code === 'email_not_confirmed') return 'Confirme seu e-mail antes de entrar.';
    if (code === 'over_email_send_rate_limit') return 'Muitas tentativas. Tente novamente mais tarde.';
    return (error && error.message) || 'Não foi possível concluir a operação.';
  }
  const profileFields = {"accountDisplayName":"display_name","accountCpf":"cpf","accountCep":"postal_code","accountStreet":"street","accountNumber":"address_number","accountComplement":"complement","accountNeighborhood":"neighborhood","accountCity":"city","accountState":"state"};
  function digits(value) { return String(value || '').replace(/\D/g, ''); }
  function validCPF(value) {
    if (!/^\d{11}$/.test(value) || /^(\d)\1{10}$/.test(value)) return false;
    for (let n = 9; n <= 10; n++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += Number(value[i]) * (n + 1 - i);
      if (((sum * 10) % 11) % 10 !== Number(value[n])) return false;
    }
    return true;
  }
  async function loadProfile(user) {
    const result = await client.from('customer_profiles').select(Object.values(profileFields).join(',')).eq('id', user.id).maybeSingle();
    if (result.error) { message('Conta conectada, mas os dados não puderam ser carregados. Recarregue antes de editar.', true); return false; }
    for (const [id, key] of Object.entries(profileFields)) {
      const field = document.getElementById(id);
      if (field) field.value = result.data?.[key] || '';
    }
    return true;
  }
  async function initialize() {
    if (!client) { message('Serviço de login indisponível. Recarregue a página.', true); return; }
    if (account) {
      // A rota é ocultada por padrão; o acesso aos dados é garantido pelo RLS no servidor.
      const result = await client.auth.getUser();
      if (result.error || !result.data.user) { redirectLogin(); return; }
      showAccount(result.data.user);
      if (await loadProfile(result.data.user)) { $('#profileForm').hidden = false; message(''); }
      client.auth.onAuthStateChange((_event, session) => {
        if (!session?.user) redirectLogin();
      });
    } else {
      const { data } = await client.auth.getUser();
      if (data.user) redirectAccount();
    }
  }
  if (form) form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!client) return;
    const submit = $('#authSubmit');
    const email = $('#authEmail').value.trim();
    const password = $('#authPassword').value;
    const mode = $('input[name="authMode"]:checked')?.value || 'login';
    submit.disabled = true;
    message('Processando…');
    try {
      if (mode === 'register') {
        const { data, error } = await client.auth.signUp({
          email, password,
          options: { emailRedirectTo: publicUrl + 'entrar.html' }
        });
        if (error) throw error;
        if (!data.session) {
          message('Cadastro solicitado! Confira seu e-mail e clique no link de confirmação.');
        } else redirectAccount();
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        redirectAccount();
      }
    } catch (error) { message(friendlyError(error), true); }
    finally { submit.disabled = false; }
  });
  const signOut = $('#accountLogout');
  if (signOut) signOut.addEventListener('click', async () => {
    signOut.disabled = true;
    const { error } = await client.auth.signOut();
    if (error) { message(friendlyError(error), true); signOut.disabled = false; }
    else redirectLogin();
  });
  const profile = $('#profileForm');
  if (profile) profile.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('#profileSave');
    button.disabled = true;
    try {
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError || !user) { redirectLogin(); return; }
      const values = {};
      for (const [id, key] of Object.entries(profileFields)) values[key] = document.getElementById(id).value.trim() || null;
      values.display_name = values.display_name || '';
      values.cpf = digits(values.cpf) || null;
      values.postal_code = digits(values.postal_code) || null;
      values.state = values.state?.toUpperCase() || null;
      if (values.cpf && !validCPF(values.cpf)) { message('Confira o CPF informado.', true); return; }
      if (values.postal_code && !/^\d{8}$/.test(values.postal_code)) { message('Informe um CEP com oito dígitos.', true); return; }
      if (values.state && !/^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/.test(values.state)) { message('Informe uma UF válida.', true); return; }
      const { error } = await client.from('customer_profiles').upsert({id:user.id, ...values, updated_at:new Date().toISOString()}, {onConflict:'id'});
      if (error) { message('Não foi possível salvar seus dados. Tente novamente.', true); return; }
      message('Seus dados foram salvos com sucesso.');
    } catch { message('Não foi possível salvar seus dados. Tente novamente.', true); }
    finally { button.disabled = false; }
  });
  if (form) {
    const password = $('#authPassword');
    const toggle = $('#togglePassword');
    function updateMode() {
      const register = $('input[name="authMode"]:checked')?.value === 'register';
      $('#authTitle').textContent = register ? 'Crie sua conta' : 'Bem-vindo de volta';
      $('#authSubmit').textContent = register ? 'CRIAR MINHA CONTA' : 'ENTRAR NA MINHA CONTA';
      password.autocomplete = register ? 'new-password' : 'current-password';
      message('');
    }
    form.querySelectorAll('input[name="authMode"]').forEach(input => input.addEventListener('change', updateMode));
    if (toggle) toggle.addEventListener('click', () => {
      const visible = password.type === 'password';
      password.type = visible ? 'text' : 'password';
      toggle.textContent = visible ? 'Ocultar' : 'Mostrar';
      toggle.setAttribute('aria-pressed', String(visible));
    });
    updateMode();
  }
  initialize().catch((error) => { console.error(error); message('Não foi possível verificar a sessão. Recarregue a página.', true); });
})();
