(() => {
  const products = Array.isArray(window.STORE_PRODUCTS) ? window.STORE_PRODUCTS : [];
  const config = window.STORE_CONFIG || {};
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const grid = $('#productGrid');
  const count = $('#visibleCount');
  const search = $('#searchInput');
  const sort = $('#sortSelect');
  const countBadge = $('#cartCount');
  const drawer = $('#cartDrawer');
  const backdrop = $('#drawerBackdrop');
  const toast = $('#toast');
  let activeFilter = 'all';
  let activeProduct = null;
  let cart = loadCart();
  let toastTimer;

  function loadCart() {
    try { const v = JSON.parse(localStorage.getItem('boleiro_lv_list') || '[]'); return Array.isArray(v) ? v : []; }
    catch { return []; }
  }
  function saveCart() { localStorage.setItem('boleiro_lv_list', JSON.stringify(cart)); updateCart(); }
  function money(v) { return v == null ? 'Consulte valor' : Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
  function toastMsg(message) { toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(()=>toast.classList.remove('show'),2600); }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  function renderProducts() {
    let list = [...products];
    const q = (search.value || '').trim().toLocaleLowerCase('pt-BR');
    if (activeFilter !== 'all') list = list.filter(p => p.state === activeFilter);
    if (q) list = list.filter(p => `${p.name} ${p.club} ${p.state}`.toLocaleLowerCase('pt-BR').includes(q));
    if (sort.value === 'az') list.sort((a,b)=>a.club.localeCompare(b.club,'pt-BR'));
    if (sort.value === 'za') list.sort((a,b)=>b.club.localeCompare(a.club,'pt-BR'));
    if (sort.value === 'default') list.sort((a,b)=>a.order-b.order);
    count.textContent = list.length;
    if (!list.length) {
      grid.innerHTML = '<div class="no-results"><strong>Nenhum clube encontrado.</strong>Tente outro nome ou filtro.</div>';
      return;
    }
    grid.innerHTML = list.map(p => `
      <article class="product-card">
        <button class="product-image" type="button" data-open="${esc(p.id)}" aria-label="Ver ${esc(p.name)}">
          <img src="${esc(p.image)}" alt="Ilustração provisória da ${esc(p.name)}" loading="lazy">
          <span class="image-label">IMAGEM ILUSTRATIVA</span>
        </button>
        <div class="product-info">
          <div class="product-state">${esc(p.state)} · CATÁLOGO INICIAL</div>
          <h3>${esc(p.name)}</h3>
          <div class="product-desc">Modelos e tamanhos sob consulta.</div>
          <div class="product-bottom"><span class="price-text">${money(p.price)}</span><button class="add-button" type="button" data-open="${esc(p.id)}">CONSULTAR MANTO +</button></div>
        </div>
      </article>`).join('');
  }

  function updateCart() {
    const total = cart.reduce((sum,item)=>sum + item.qty,0);
    countBadge.textContent = total;
    const target = $('#drawerItems');
    if (!cart.length) {
      target.innerHTML = '<div class="empty-cart"><span>⚽</span><strong>Sua lista está vazia.</strong><p>Adicione as camisas que você quer consultar.</p></div>';
      return;
    }
    target.innerHTML = cart.map(item => {
      const p = products.find(x=>x.id===item.id); if(!p) return '';
      return `<div class="cart-line"><img src="${esc(p.image)}" alt=""><div><strong>${esc(p.name)}</strong><small>Quantidade: ${item.qty} · preço a consultar</small></div><button type="button" data-remove="${esc(p.id)}" aria-label="Remover ${esc(p.name)}">×</button></div>`;
    }).join('');
  }

  function openDrawer() { drawer.classList.add('open'); backdrop.classList.add('open'); drawer.setAttribute('aria-hidden','false'); document.body.classList.add('no-scroll'); }
  function closeDrawer() { drawer.classList.remove('open'); backdrop.classList.remove('open'); drawer.setAttribute('aria-hidden','true'); document.body.classList.remove('no-scroll'); }
  function openProduct(id) {
    const p=products.find(x=>x.id===id); if(!p) return; activeProduct=p;
    $('#modalImage').innerHTML=`<img src="${esc(p.image)}" alt="Ilustração provisória da ${esc(p.name)}">`;
    $('#modalTitle').textContent=p.name;
    $('#modalDescription').textContent=p.description;
    $('#modalPrice').textContent=money(p.price);
    $('#modalSizes').textContent=(p.sizes && p.sizes.length) ? p.sizes.join(', ') : 'A confirmar';
    $('#modalQuantity').value=1;
    $('#productModalBackdrop').classList.add('open');
    document.body.classList.add('no-scroll');
  }
  function closeProduct() { $('#productModalBackdrop').classList.remove('open'); if(!drawer.classList.contains('open')) document.body.classList.remove('no-scroll'); activeProduct=null; }
  function addToCart(id, qty=1) {
    const found=cart.find(x=>x.id===id);
    if(found) found.qty=Math.min(20,found.qty+qty); else cart.push({id,qty:Math.min(20,qty)});
    saveCart(); toastMsg('Camisa adicionada à sua lista.');
  }
  function addActiveProduct() {
    if(!activeProduct) return;
    const qty=Math.max(1,Math.min(10,parseInt($('#modalQuantity').value,10)||1));
    addToCart(activeProduct.id,qty); closeProduct();
  }
  function contactMessage() {
    const msg='Olá! Gostaria de consultar as camisas da Boleiro LV Mantos.';
    openWhatsApp(msg);
  }
  function openWhatsApp(message) {
    const number=(config.whatsappNumber||'').replace(/\D/g,'');
    if(!number) { toastMsg('WhatsApp ainda não configurado. Veja o arquivo js/config.js.'); return; }
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`,'_blank','noopener');
  }
  function checkout() {
    if(!cart.length) { toastMsg('Adicione pelo menos uma camisa à sua lista.'); return; }
    const lines=cart.map(item=>{const p=products.find(x=>x.id===item.id);return p?`• ${p.name} — quantidade: ${item.qty}`:''}).filter(Boolean);
    const message=`Olá! Quero consultar estes produtos da Boleiro LV Mantos:\n\n${lines.join('\n')}\n\nPor favor, informe preço, modelos, tamanhos, disponibilidade e opções de entrega. Ainda não estou confirmando a compra.`;
    openWhatsApp(message);
  }

  grid.addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(b)openProduct(b.dataset.open);});
  $('#drawerItems').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(b){cart=cart.filter(x=>x.id!==b.dataset.remove);saveCart();toastMsg('Item removido.');}});
  $('#clubFilters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;activeFilter=b.dataset.filter;$$('.filter-chip').forEach(x=>x.classList.toggle('selected',x===b));renderProducts();});
  search.addEventListener('input',renderProducts); sort.addEventListener('change',renderProducts);
  $('#openCart').addEventListener('click',openDrawer); $('#closeCart').addEventListener('click',closeDrawer); backdrop.addEventListener('click',closeDrawer);
  $('#closeProductModal').addEventListener('click',closeProduct); $('#productModalBackdrop').addEventListener('click',e=>{if(e.target.id==='productModalBackdrop')closeProduct();});
  $('#modalAddButton').addEventListener('click',addActiveProduct);
  $('#qtyMinus').addEventListener('click',()=>$('#modalQuantity').value=Math.max(1,(parseInt($('#modalQuantity').value,10)||1)-1));
  $('#qtyPlus').addEventListener('click',()=>$('#modalQuantity').value=Math.min(10,(parseInt($('#modalQuantity').value,10)||1)+1));
  $('#checkoutButton').addEventListener('click',checkout);
  $('#clearCart').addEventListener('click',()=>{cart=[];saveCart();toastMsg('Sua lista foi limpa.');});
  $$('[data-contact]').forEach(b=>b.addEventListener('click',contactMessage));
  $('#year').textContent=new Date().getFullYear();
  $('#menuToggle').addEventListener('click',()=>{const nav=$('#mainNav');const open=nav.classList.toggle('open');$('#menuToggle').setAttribute('aria-expanded',String(open));});
  $$('#mainNav a').forEach(a=>a.addEventListener('click',()=>{$('#mainNav').classList.remove('open');$('#menuToggle').setAttribute('aria-expanded','false');}));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDrawer();closeProduct();$('#mainNav').classList.remove('open');}});
  renderProducts(); updateCart();
})();
