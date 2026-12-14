(() => {
  const products = Array.isArray(window.STORE_PRODUCTS) ? window.STORE_PRODUCTS : [];
  const config = window.STORE_CONFIG || {};
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const grid = $('#productGrid'), count = $('#visibleCount'), search = $('#searchInput'), sort = $('#sortSelect');
  const countBadge = $('#cartCount'), drawer = $('#cartDrawer'), backdrop = $('#drawerBackdrop'), toast = $('#toast');
  const clubFilters = $('#clubFilters'), loadMore = $('#loadMoreProducts');
  const clubs = [
    ['atletico-mineiro','Atlético Mineiro'],['corinthians','Corinthians'],['cruzeiro','Cruzeiro'],
    ['flamengo','Flamengo'],['fluminense','Fluminense'],['gremio','Grêmio'],['internacional','Internacional'],
    ['palmeiras','Palmeiras'],['santos','Santos'],['sao-paulo','São Paulo'],['vasco','Vasco da Gama']
  ];
  let activeFilter = 'all', activeProduct = null, visibleLimit = 36, toastTimer;
  function loadCart() {
    try { const items = JSON.parse(localStorage.getItem('boleiro_lv_list') || '[]'); return Array.isArray(items) ? items.filter(x => products.some(p => p.id === x.id)) : []; }
    catch { return []; }
  }
  let cart = loadCart();
  function saveCart() { try { localStorage.setItem('boleiro_lv_list', JSON.stringify(cart)); } catch (e) { console.warn('Não foi possível salvar a lista neste navegador.', e); } updateCart(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function toastMsg(message) { toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600); }
  function renderClubFilters() {
    const counts = Object.fromEntries(clubs.map(c => [c[0], products.filter(p => p.clubKey === c[0]).length]));
    clubFilters.innerHTML = '<button class="filter-chip selected" data-filter="all">Todos os clubes <span>' + products.length + '</span></button>' + clubs.map(c => '<button class="filter-chip" data-filter="' + c[0] + '"' + (counts[c[0]] ? '' : ' disabled') + '>' + esc(c[1]) + ' <span>' + counts[c[0]] + '</span></button>').join('');
  }
  function renderProducts() {
    let list = products.slice();
    const q = (search.value || '').trim().toLocaleLowerCase('pt-BR');
    if (activeFilter !== 'all') list = list.filter(p => p.clubKey === activeFilter);
    if (q) list = list.filter(p => (p.name + ' ' + p.club).toLocaleLowerCase('pt-BR').includes(q));
    if (sort.value === 'az') list.sort((a,b) => a.name.localeCompare(b.name, 'pt-BR'));
    if (sort.value === 'za') list.sort((a,b) => b.name.localeCompare(a.name, 'pt-BR'));
    if (sort.value === 'default') list.sort((a,b) => a.order - b.order);
    count.textContent = String(list.length);
    if (!list.length) { grid.innerHTML = '<div class="no-results"><strong>Nenhum modelo encontrado.</strong>Tente outro nome ou clube.</div>'; loadMore.hidden = true; return; }
    const visible = list.slice(0, visibleLimit);
    grid.innerHTML = visible.map(p => '<article class="product-card">' +
      '<div class="product-image">' + (p.images && p.images.length ? '<img src="' + esc(p.images[0]) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" onerror="this.remove();this.parentElement.classList.add(\'image-missing\')">' : '<div class="image-placeholder"><strong>' + esc(p.club) + '</strong><small>FOTO EM BREVE</small></div>') + '<span class="image-label">' + (p.images && p.images.length ? p.images.length + ' FOTOS' : 'SEM FOTO') + '</span></div>' +
      '<div class="product-info"><div class="product-state">' + esc(p.club) + ' · REFERÊNCIA #' + esc(p.supplierAlbumId) + '</div>' +
      '<h3 title="' + esc(p.name) + '">' + esc(p.name) + '</h3><div class="product-desc">Confira as fotos originais, a versão e os tamanhos no álbum do fornecedor.</div>' +
      '<div class="product-bottom"><span class="price-text">Preço a consultar</span><button class="add-button" type="button" data-open="' + esc(p.id) + '">CONSULTAR +</button></div></div></article>').join('');
    loadMore.hidden = visible.length >= list.length;
  }
  function updateCart() {
    countBadge.textContent = cart.reduce((sum,item) => sum + item.qty, 0);
    const target = $('#drawerItems');
    if (!cart.length) { target.innerHTML = '<div class="empty-cart"><span>⚽</span><strong>Sua lista está vazia.</strong><p>Adicione os modelos que deseja consultar.</p></div>'; return; }
    target.innerHTML = cart.map(item => { const p = products.find(x => x.id === item.id); if (!p) return ''; return '<div class="cart-line"><div class="cart-line-mark">LV</div><div><strong>' + esc(p.name) + '</strong><small>Quantidade: ' + item.qty + ' · preço a consultar</small></div><button type="button" data-remove="' + esc(p.id) + '" aria-label="Remover item">×</button></div>'; }).join('');
  }
  function openDrawer() { drawer.classList.add('open'); backdrop.classList.add('open'); drawer.setAttribute('aria-hidden','false'); document.body.classList.add('no-scroll'); }
  function closeDrawer() { drawer.classList.remove('open'); backdrop.classList.remove('open'); drawer.setAttribute('aria-hidden','true'); document.body.classList.remove('no-scroll'); }
  function openProduct(id) {
    const p = products.find(x => x.id === id); if (!p) return; activeProduct = p;
    $('#modalImage').innerHTML = p.images && p.images.length ? '<div class="modal-gallery">' + p.images.map((src, i) => '<img src="' + esc(src) + '" alt="' + esc(p.name) + ' — foto ' + (i + 1) + '" loading="' + (i === 0 ? 'eager' : 'lazy') + '" decoding="async" onerror="this.remove()">').join('') + '</div>' : '<div class="image-placeholder modal-placeholder"><strong>' + esc(p.club) + '</strong><small>FOTOS AINDA NÃO DISPONÍVEIS</small></div>';
    $('#modalTitle').textContent = p.name;
    $('#modalDescription').textContent = (p.images && p.images.length ? p.images.length + ' fotos cadastradas para este modelo.' : 'Ainda não há fotos recuperadas deste modelo.') + ' Confirme versão, tamanhos, preço e disponibilidade com a loja antes de fazer o pedido.';
    $('#modalPrice').textContent = 'A CONSULTAR'; $('#modalSizes').textContent = 'A CONFIRMAR'; $('#modalQuantity').value = 1;
    $('.modal-footnote').textContent = 'Adicionar à lista registra apenas uma solicitação de consulta; não confirma estoque ou compra.';
    $('#productModalBackdrop').classList.add('open'); document.body.classList.add('no-scroll');
  }
  function closeProduct() { $('#productModalBackdrop').classList.remove('open'); if (!drawer.classList.contains('open')) document.body.classList.remove('no-scroll'); activeProduct = null; }
  function addToCart(id, qty=1) { const found = cart.find(x => x.id === id); if (found) found.qty = Math.min(20, found.qty + qty); else cart.push({id,qty:Math.min(20,qty)}); saveCart(); toastMsg('Item adicionado à sua lista.'); }
  function addActiveProduct() { if (!activeProduct) return; const qty = Math.max(1, Math.min(10, parseInt($('#modalQuantity').value,10) || 1)); addToCart(activeProduct.id, qty); closeProduct(); }
  function openWhatsApp(message) { const number = (config.whatsappNumber || '').replace(/\D/g,''); if (!number) { toastMsg('WhatsApp ainda não configurado. Veja js/config.js.'); return; } window.open('https://wa.me/' + number + '?text=' + encodeURIComponent(message), '_blank', 'noopener'); }
  function contactMessage() { openWhatsApp('Olá! Gostaria de consultar os modelos da Boleiro LV Mantos.'); }
  function checkout() {
    if (!cart.length) { toastMsg('Adicione pelo menos um item à sua lista.'); return; }
    const lines = cart.map(item => { const p = products.find(x => x.id === item.id); return p ? '• ' + p.name + ' — quantidade: ' + item.qty : ''; }).filter(Boolean);
    openWhatsApp('Olá! Quero consultar estes itens da Boleiro LV Mantos:\n\n' + lines.join('\n\n') + '\n\nPor favor, confirme preço, versão, tamanhos, disponibilidade e entrega. Esta mensagem não confirma compra.');
  }
  grid.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openProduct(b.dataset.open); });
  $('#drawerItems').addEventListener('click', e => { const b = e.target.closest('[data-remove]'); if (b) { cart = cart.filter(x => x.id !== b.dataset.remove); saveCart(); toastMsg('Item removido.'); } });
  clubFilters.addEventListener('click', e => { const b = e.target.closest('[data-filter]'); if (!b || b.disabled) return; activeFilter = b.dataset.filter; $$('.filter-chip').forEach(x => x.classList.toggle('selected', x === b)); visibleLimit = 36; renderProducts(); });
  search.addEventListener('input', () => { visibleLimit = 36; renderProducts(); }); sort.addEventListener('change', () => { visibleLimit = 36; renderProducts(); });
  loadMore.addEventListener('click', () => { visibleLimit += 36; renderProducts(); });
  $('#openCart').addEventListener('click', openDrawer); $('#closeCart').addEventListener('click', closeDrawer); backdrop.addEventListener('click', closeDrawer);
  $('#closeProductModal').addEventListener('click', closeProduct); $('#productModalBackdrop').addEventListener('click', e => { if (e.target.id === 'productModalBackdrop') closeProduct(); });
  $('#modalAddButton').addEventListener('click', addActiveProduct);
  $('#qtyMinus').addEventListener('click', () => $('#modalQuantity').value = Math.max(1, (parseInt($('#modalQuantity').value,10) || 1) - 1));
  $('#qtyPlus').addEventListener('click', () => $('#modalQuantity').value = Math.min(10, (parseInt($('#modalQuantity').value,10) || 1) + 1));
  $('#checkoutButton').addEventListener('click', checkout); $('#clearCart').addEventListener('click', () => { cart = []; saveCart(); toastMsg('Sua lista foi limpa.'); });
  $$('[data-contact]').forEach(b => b.addEventListener('click', contactMessage));
  $('#year').textContent = new Date().getFullYear();
  $('#menuToggle').addEventListener('click', () => { const nav = $('#mainNav'); const open = nav.classList.toggle('open'); $('#menuToggle').setAttribute('aria-expanded', String(open)); });
  $$('#mainNav a').forEach(a => a.addEventListener('click', () => { $('#mainNav').classList.remove('open'); $('#menuToggle').setAttribute('aria-expanded','false'); }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeDrawer(); closeProduct(); $('#mainNav').classList.remove('open'); } });
  renderClubFilters(); renderProducts(); updateCart();
})();