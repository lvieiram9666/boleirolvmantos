(async () => {
  if (window.STORE_CATALOG_READY) await window.STORE_CATALOG_READY;
  const products = Array.isArray(window.STORE_PRODUCTS) ? window.STORE_PRODUCTS : [];
  // Keep cart and account records intact. Only the public shelves require a photo.
  const visibleProducts = () => products.filter(p => p.images?.length);
  const config = window.STORE_CONFIG || {};
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const grid = $('#productGrid'), count = $('#visibleCount'), search = $('#headerSearch'), sort = $('#sortSelect');
  const countBadge = $('#cartCount'), drawer = $('#cartDrawer'), backdrop = $('#drawerBackdrop'), toast = $('#toast');
  const clubFilters = $('#clubFilters'), pagination = $('#catalogPagination');
  const headerSearch = $('#headerSearch');
  const clubs = window.STORE_CLUBS || [["atletico-mineiro","Atlético Mineiro"],["corinthians","Corinthians"],["cruzeiro","Cruzeiro"],["flamengo","Flamengo"],["fluminense","Fluminense"],["gremio","Grêmio"],["internacional","Internacional"],["palmeiras","Palmeiras"],["santos","Santos"],["sao-paulo","São Paulo"],["vasco","Vasco da Gama"],["bahia","Bahia"],["botafogo","Botafogo"],["sport-recife","Sport Recife"],["sporting-cp","Sporting CP"],["cruz-azul","Cruz Azul"],["real-oviedo","Real Oviedo"],["sporting-gijon","Sporting de Gijón"],["brasil","Seleção Brasileira"],["manchester-city","Manchester City"],["ceara","Ceará"],["santa-cruz","Santa Cruz"],["nautico","Náutico"],["botafogo-sp","Botafogo-SP"],["esportivos","Esportivos"],["santa-clara","Santa Clara"],["remo","Remo"]];
  let activeFilter = 'all', activeTypeFilter = 'all', activeProduct = null, currentPage = 1, pageSize = 10, toastTimer;
  function loadCart() {
    try {
      const items = JSON.parse(localStorage.getItem('boleiro_lv_list') || '[]');
      return Array.isArray(items)
        ? items.filter(x => products.some(p => p.id === x.id)).map(x => ({
            ...x,
            size: translateSizeLabel(x.size || 'A confirmar'),
            customName: String(x.customName || ''),
            customNumber: String(x.customNumber || ''),
            extraCustomization: String(x.extraCustomization || '')
          }))
        : [];
    } catch { return []; }
  }
  let cart = loadCart();
  let appliedCoupon='',couponPercent=0,couponRequest=0;
  function loadFavorites() {
    try {
      const stored = JSON.parse(localStorage.getItem('boleiro_lv_favorites') || '[]');
      return Array.isArray(stored) ? stored.filter(id => products.some(p => p.id === id)) : [];
    } catch { return []; }
  }
  let favorites = loadFavorites();
  function saveFavorites() {
    try { localStorage.setItem('boleiro_lv_favorites', JSON.stringify(favorites)); }
    catch (error) { console.warn('Não foi possível salvar os favoritos neste navegador.', error); }
  }
  function isFavorite(id) { return favorites.includes(id); }
  function renderFavorites() {
    const saved = visibleProducts().filter(p => isFavorite(p.id));
    $('#favoriteCount').textContent = String(saved.length);
    $('#favoritesLink').setAttribute('aria-label', 'Favoritos (' + saved.length + ')');
    if ($('#favoritos').hidden) return;
    const list = $('#favoritesGrid');
    $('#favoritesEmpty').hidden = saved.length > 0;
    list.innerHTML = saved.map(productCardMarkup).join('');
    bindCardImageMotion(list);
  }
  function showFavorites(open) {
    $('#favoritos').hidden = !open;
    if (!open) {
      $('#favoritesLink').removeAttribute('aria-current');
      return;
    }
    closeCatalogMenus();
    $('#favoritesLink').setAttribute('aria-current', 'page');
    renderFavorites();
    $('#favoritesTitle').focus({preventScroll:true});
    window.scrollTo({top:0, behavior:'instant'});
  }
  function syncFavoriteButtons() {
    renderFavorites();
    $$('[data-favorite]').forEach(button => {
      const active = isFavorite(button.dataset.favorite);
      button.classList.toggle('is-favorite', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', active ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
      const text = button.querySelector('[data-favorite-label]');
      if (text) text.textContent = active ? 'SALVO NOS FAVORITOS' : 'ADICIONAR AOS FAVORITOS';
      else button.innerHTML = '<span aria-hidden="true">' + (active ? '♥' : '♡') + '</span>';
    });
    const detailButton = $('#modalFavoriteButton');
    if (detailButton && activeProduct) {
      const active = isFavorite(activeProduct.id);
      detailButton.classList.toggle('is-favorite', active);
      detailButton.setAttribute('aria-pressed', String(active));
      detailButton.innerHTML = '<span aria-hidden="true">' + (active ? '♥' : '♡') + '</span><span data-favorite-label>' + (active ? 'SALVO NOS FAVORITOS' : 'ADICIONAR AOS FAVORITOS') + '</span>';
    }
  }
  function toggleFavorite(id) {
    if (!products.some(product => product.id === id)) return;
    favorites = isFavorite(id) ? favorites.filter(item => item !== id) : [...favorites, id];
    saveFavorites();
    syncFavoriteButtons();
    toastMsg(isFavorite(id) ? 'Produto adicionado aos favoritos.' : 'Produto removido dos favoritos.');
  }
  function saveCart() { try { localStorage.setItem('boleiro_lv_list', JSON.stringify(cart)); window.BOLEIRO_CART_PAYMENT?.changed(); } catch (e) { console.warn('Não foi possível salvar o carrinho neste navegador.', e); } updateCart(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function normalizeSearch(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim(); }
  function productPriceCents(product) {
    if (Number.isInteger(product.price) && product.price >= 0) return product.price;
    const name = normalizeSearch(product.name || '');
    if (/\bnba\b/.test(name)) return 20990;
    if (/\bshorts?\b|bermuda/.test(name)) return 13990;
    if (/infantil|bebe|kids|baby|juvenil|kit infantil/.test(name)) return 16990;
    if (/retro/.test(name)) return 18990;
    if (/manga longa|long sleeve|long-sleeved/.test(name)) return 16990;
    if (/versao jogador|edicao de jogador|player version|player edition/.test(name)) {
      if (/adidas/.test(name)) return 16990;
      return 18990;
    }
    return 14990;
  }
  function formatPrice(cents) {
    return new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL' }).format(cents / 100);
  }
  function translateSizeLabel(size) {
    const value = String(size || '').trim().toUpperCase();
    const map = { XS:'PP', S:'P', M:'M', L:'G', XL:'GG', XXL:'XGG', '2XL':'XGG', XXXL:'XXG', '3XL':'XXG', XXXXL:'XXXG', '4XL':'XXXG', '4X':'XXXG' };
    return map[value] || size || 'A confirmar';
  }
  function sizeSurchargeCents(size) {
    const value = String(translateSizeLabel(size)).toUpperCase();
    if (value === 'XGG') return 1290;
    if (value === 'XXG' || value === 'XXXG') return 2490;
    return 0;
  }
  function cartItemExtrasCents(item) {
    return sizeSurchargeCents(item.size) +
      (item.customName && item.customNumber ? 3990 : 0) +
      (item.extraCustomization ? 1990 : 0);
  }
  function modalExtrasCents() {
    return sizeSurchargeCents($('#modalSizeSelect').value) +
      ($('#modalNameNumberToggle').checked ? 3990 : 0) +
      ($('#modalExtraCustomizationToggle').checked ? 1990 : 0);
  }
  function updateModalPricePreview() {
    if (!activeProduct) return;
    $('#modalPrice').textContent = formatPrice(productPriceCents(activeProduct) + modalExtrasCents());
  }
  function cartTotals() {
    let basePrices = [];
    let extrasSubtotal = 0;
    cart.forEach(item => {
      const product = products.find(p => p.id === item.id);
      if (!product) return;
      const base = productPriceCents(product);
      const extras = cartItemExtrasCents(item);
      for (let i = 0; i < item.qty; i++) {
        basePrices.push(base);
        extrasSubtotal += extras;
      }
    });
    const baseSubtotal = basePrices.reduce((sum, price) => sum + price, 0);
    let promotionalBase = 0;
    for (let i = 0; i < basePrices.length; i += 3) {
      const group = basePrices.slice(i, i + 3);
      const groupSubtotal = group.reduce((sum, price) => sum + price, 0);
      promotionalBase += group.length === 3 ? Math.min(groupSubtotal, 30000) : groupSubtotal;
    }
    const discount = baseSubtotal - promotionalBase;
    const subtotal = baseSubtotal + extrasSubtotal;
    const quantity = basePrices.length;
    const couponDiscount=appliedCoupon&&discount===0?Math.round((promotionalBase+extrasSubtotal)*couponPercent/100):0;
    return {
      couponDiscount,
      subtotal,
      discount,
      shipping: 0,
      total: promotionalBase + extrasSubtotal - couponDiscount,
      quantity,
      bundles: Math.floor(quantity / 3),
      extras: extrasSubtotal
    };
  }
  function validCPF(value) {
    const cpf = String(value || '').replace(/\D/g, '');
    if (cpf.length !== 11 || /^([0-9])\1{10}$/.test(cpf)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += Number(cpf[i]) * (10 - i);
    let digit = (sum * 10) % 11;
    if (digit === 10) digit = 0;
    if (digit !== Number(cpf[9])) return false;
    sum = 0;
    for (let i = 0; i < 10; i++) sum += Number(cpf[i]) * (11 - i);
    digit = (sum * 10) % 11;
    if (digit === 10) digit = 0;
    return digit === Number(cpf[10]);
  }
  function maskCPF(value) {
    return value.replace(/\D/g,'').slice(0,11).replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');
  }
  function maskCEP(value) {
    return value.replace(/\D/g,'').slice(0,8).replace(/(\d{5})(\d)/,'$1-$2');
  }
  function toastMsg(message) { toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600); }
  function renderClubFilters() {
    const hasClub = Object.fromEntries(clubs.map(c => [
      c[0], visibleProducts().some(p => p.clubKey === c[0])
    ]));
    clubFilters.innerHTML =
      '<button class="filter-chip selected" data-filter="all">Todos os clubes</button>' +
      clubs.map(c =>
        '<button class="filter-chip" data-filter="' + c[0] + '"' +
        (hasClub[c[0]] ? '' : ' disabled') + '>' + esc(c[1]) + '</button>'
      ).join('');
    const select = $('#catalogClubFilter');
    if (select) {
      select.innerHTML = '<option value="all">Todos os times</option>' +
        clubs.filter(c => hasClub[c[0]]).map(c =>
          '<option value="' + c[0] + '">' + esc(c[1]) + '</option>'
        ).join('');
      select.value = activeFilter;
    }
  }
  function describeProduct(product) {
    const name = String(product.name || "").toLocaleLowerCase("pt-BR");
    if (name.includes("retrô")) return "Um modelo retrô para celebrar a história do seu clube.";
    if (name.includes("infantil") || name.includes("bebê")) return "Uma opção para os pequenos vestirem as cores do time.";
    if (name.includes("feminina")) return "Um modelo feminino para levar as cores do seu time com você.";
    if (name.includes("titular")) return "Modelo titular. Consulte tamanhos e disponibilidade com nossa equipe.";
    if (name.includes("visitante") || name.includes("terceira camisa")) return "Outra forma de vestir as cores do seu clube.";
    if (name.includes("goleiro")) return "Modelo de goleiro para completar sua coleção.";
    return "Escolha seu modelo e consulte tamanhos, valor e disponibilidade com a gente.";
  }
  // Retry the same file on the store domain, including cart and modal photos.
  const rawPhotos = 'https://raw.githubusercontent.com/lvieiram9666/boleirolvmantos/main/assets/camisas/';
  document.addEventListener('error', event => {
    const img = event.target;
    if (img instanceof HTMLImageElement && img.src.startsWith(rawPhotos)) {
      event.stopPropagation();
      img.src = '/assets/camisas/' + img.src.slice(rawPhotos.length);
    }
  }, true);
  function productGalleryMarkup(product) {
    const images = Array.isArray(product.images) ? product.images : [];
    const heart = '<button type="button" class="favorite-toggle' + (isFavorite(product.id) ? ' is-favorite' : '') + '" data-favorite="' + esc(product.id) + '" aria-label="' + (isFavorite(product.id) ? 'Remover dos favoritos' : 'Adicionar aos favoritos') + ' aria-pressed="' + String(isFavorite(product.id)) + '"><span aria-hidden="true">' + (isFavorite(product.id) ? '♥' : '♡') + '</span></button>';
    if (!images.length) {
      return '<div class="product-image image-unavailable" data-open="' + esc(product.id) + '"><div class="image-placeholder"><strong>' + esc(product.club) + '</strong><small>FOTO EM BREVE</small></div>' + heart + '</div>';
    }
    const slides = images.map((src, index) =>
      '<img src="' + esc(src) + '" alt="' + esc(product.name) + ' — foto ' + (index + 1) + '" loading="' + (index === 0 ? 'eager' : 'lazy') + '" decoding="async">'
    ).join("");
    return '<div class="product-image" data-image-rotator data-image-count="' + images.length + '" data-open="' + esc(product.id) + '" role="button" tabindex="0" aria-label="Ver detalhes de ' + esc(product.name) + '">' +
      '<div class="product-image-track" style="--slide-count:' + images.length + '">' + slides + '</div>' +
      heart +
      '</div>';
  }
  function bindCardImageMotion(root=grid) {
    $$('[data-image-rotator]', root).forEach(imageBox => {
      const track = $('.product-image-track', imageBox);
      if (!track) return;
      let total = track.children.length;

      let current = 0;
      const showSlide = index => {
        current = Math.max(0, Math.min(total - 1, index));
        track.style.transform = 'translate3d(-' + (current * 100 / total) + '%,0,0)';
        imageBox.dataset.activeImage = String(current + 1);
      };

      for (const img of $$('img', track)) {
        const failed = () => {
          const index = Array.from(track.children).indexOf(img);
          if (index < 0) return;
          img.remove();
          total = track.children.length;
          imageBox.dataset.imageCount = String(total);
          if (!total) {
            imageBox.closest('.product-card').remove();
            return;
          }
          track.style.setProperty('--slide-count', String(total));
          showSlide(index < current ? current - 1 : current);
        };
        img.addEventListener('error', failed);
        if (img.complete && !img.naturalWidth && !img.src.startsWith(rawPhotos)) failed();
      }
      if (total < 2) return;
      // A posição horizontal do ponteiro seleciona a foto correspondente.
      // Isso evita depender de temporizadores que podem falhar durante o hover.
      imageBox.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        const bounds = imageBox.getBoundingClientRect();
        if (!bounds.width) return;
        const progress = Math.max(0, Math.min(0.9999, (event.clientX - bounds.left) / bounds.width));
        showSlide(Math.floor(progress * total));
      });

      imageBox.addEventListener('pointerleave', () => {
        showSlide(0);
      });

      imageBox.addEventListener('focusin', () => showSlide(Math.min(1, total - 1)));
      imageBox.addEventListener('focusout', () => showSlide(0));
    });
  }
  function productCardMarkup(p) {
    const price = productPriceCents(p);
    return '<article class="product-card">' +
      productGalleryMarkup(p) +
      '<div class="product-info">' +
      '<h3 title="' + esc(p.name) + '"><button class="product-title-button" type="button" data-open="' + esc(p.id) + '">' + esc(p.name) + '</button></h3>' +
      '<strong class="product-price">' + formatPrice(price) + '</strong>' +
      '<button class="product-shipping" type="button" data-open="' + esc(p.id) + '">COMPRAR</button>' +
      '</div></article>';
  }
  function initHomeCarousel() {
    const viewport = $('#highlightsViewport');
    const track = $('#highlightsTrack');
    const dots = $('#highlightDots');
    if (!viewport || !track || !dots) return;

    const slides = $$('.highlight-slide', track);
    if (!slides.length) return;
    let activeIndex = 0;

    const slideLeft = slide =>
      viewport.scrollLeft + slide.getBoundingClientRect().left - viewport.getBoundingClientRect().left;

    dots.innerHTML = slides.map((_, index) =>
      '<button type="button" data-carousel-dot="' + index + '" aria-label="Ver destaque ' + (index + 1) + '"' +
      (index === 0 ? ' aria-current="true"' : '') + '></button>'
    ).join('');

    function updateDots() {
      const center = viewport.scrollLeft + viewport.clientWidth / 2;
      let nearest = 0;
      let distance = Infinity;
      slides.forEach((slide, index) => {
        const currentDistance = Math.abs(center - (slideLeft(slide) + slide.clientWidth / 2));
        if (currentDistance < distance) {
          distance = currentDistance;
          nearest = index;
        }
      });
      activeIndex = nearest;
      $$('[data-carousel-dot]', dots).forEach((dot, index) => {
        if (index === activeIndex) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    }

    function goTo(index) {
      activeIndex = (index + slides.length) % slides.length;
      $$('[data-carousel-dot]', dots).forEach((dot, dotIndex) => {
        if (dotIndex === activeIndex) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      viewport.scrollTo({ left: slideLeft(slides[activeIndex]), behavior: 'smooth' });
    }

    $('#highlightPrev')?.addEventListener('click', () => goTo(activeIndex - 1));
    $('#highlightNext')?.addEventListener('click', () => goTo(activeIndex + 1));
    dots.addEventListener('click', event => {
      const dot = event.target.closest('[data-carousel-dot]');
      if (dot) goTo(Number(dot.dataset.carouselDot));
    });
    viewport.addEventListener('scroll', updateDots, { passive: true });
    window.addEventListener('resize', updateDots);
    viewport.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(activeIndex - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); goTo(activeIndex + 1); }
    });
    updateDots();
  }
    function renderPagination(totalPages) {
    if (!pagination) return;
    if (totalPages <= 1) { pagination.innerHTML = ''; return; }
    const pages=[1], from=Math.max(2,currentPage-2), to=Math.min(totalPages-1,currentPage+2);
    if(from>2) pages.push('…'); for(let n=from;n<=to;n++) pages.push(n); if(to<totalPages-1) pages.push('…'); if(totalPages>1) pages.push(totalPages);
    pagination.innerHTML='<button type="button" class="page-arrow" data-page="'+Math.max(1,currentPage-1)+'"'+(currentPage===1?' disabled':'')+'>‹</button>'+pages.map(n=>n==='…'?'<span class="page-ellipsis">…</span>':'<button type="button" class="page-number'+(n===currentPage?' active':'')+'" data-page="'+n+'">'+n+'</button>').join('')+'<button type="button" class="page-arrow" data-page="'+Math.min(totalPages,currentPage+1)+'"'+(currentPage===totalPages?' disabled':'')+'>›</button>';
  }
  function closeCatalogMenus() {
    $('#clubMenu').classList.remove('open');
    $('#clubMenuToggle').setAttribute('aria-expanded', 'false');
    $('#mainNav').classList.remove('open');
    $('#menuToggle').setAttribute('aria-expanded', 'false');
  }
  function syncCatalogFilters() {
    $('#catalogClubFilter').value = activeFilter;
    $('#shirtTypeFilter').value = activeTypeFilter;
    $$('.filter-chip').forEach(chip => chip.classList.toggle('selected', chip.dataset.filter === activeFilter));
  }
  function goToCatalog() {
    closeCatalogMenus();
    const catalog = $('#camisas');
    if (!catalog) return;
    showFavorites(false);
    catalog.hidden = false;
    if (location.hash !== '#camisas') history.pushState(null, '', '#camisas');
    requestAnimationFrame(() => {
      const header = $('.site-header');
      const top = catalog.getBoundingClientRect().top + window.scrollY - (header ? header.getBoundingClientRect().height : 0) - 12;
      window.scrollTo({top: Math.max(0, top), behavior: 'instant'});
    });
  }
  function selectCatalog(club, type, query = '') {
    activeFilter = club;
    activeTypeFilter = type;
    search.value = query;
    syncCatalogFilters();
    currentPage = 1;
    renderProducts();
    goToCatalog();
  }
  function renderProducts() {
    let list = visibleProducts();
    const q = normalizeSearch(search.value);
    if (activeFilter !== 'all') list = list.filter(p => p.clubKey === activeFilter);
    if (activeTypeFilter !== 'all') {
      const category = activeTypeFilter === 'non-retro' ? 'current' : activeTypeFilter;
      list = list.filter(p => Array.isArray(p.categories) && (category === 'shirts' ? !p.categories.includes('shorts') : p.categories.includes(category)));
    }
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      list = list.filter(p => {
        const haystack = normalizeSearch([p.name, p.club, p.clubKey, p.state, p.id, p.supplierTitle, ...(p.categories || []), p.model].filter(Boolean).join(' '));
        return terms.every(term => haystack.includes(term));
      });
    }
    if (sort.value === 'az') list.sort((a,b) => a.name.localeCompare(b.name, 'pt-BR'));
    if (sort.value === 'za') list.sort((a,b) => b.name.localeCompare(a.name, 'pt-BR'));
    if (sort.value === 'default') list.sort((a,b) => a.order - b.order);
    count.textContent = String(list.length);
    const title = $('#camisas .catalog-title h2');
    if (title) {
      const clubName = clubs.find(c => c[0] === activeFilter)?.[1];
      const typeName = {shirts:'Camisas de futebol',retro:'Mantos retrô','non-retro':'Não retrô',kids:'Infantil',women:'Feminino',shorts:'Shorts',national:'Seleções nacionais'}[activeTypeFilter];
      title.textContent = [clubName, typeName].filter(Boolean).join(' — ') || 'Catálogo de produtos';
    }
    const totalPages=Math.max(1,Math.ceil(list.length/pageSize)); currentPage=Math.min(currentPage,totalPages);
    if(window.STORE_CATALOG_UNAVAILABLE){grid.innerHTML='<div class="no-results">Catálogo temporariamente indisponível. Recarregue a página ou fale com a loja.</div>';renderPagination(0);return;}
    if(!list.length){grid.innerHTML='<div class="no-results"><strong>Nenhum modelo encontrado.</strong>Experimente outro clube ou termo de busca.</div>';renderPagination(0);return;}
    const start=(currentPage-1)*pageSize; grid.innerHTML=list.slice(start,start+pageSize).map(productCardMarkup).join(''); bindCardImageMotion(); renderPagination(totalPages);
  }
  function updateCart() {
    if(appliedCoupon&&(!cart.length||cartTotals().discount>0)){
      appliedCoupon='';couponRequest++;$('#affiliateCoupon').value='';$('#affiliateCouponStatus').textContent='Cupom removido: não cumulativo com o desconto do combo.';
    }
    countBadge.textContent = cart.reduce((sum, item) => sum + item.qty, 0);
    if ($('#headerCartTotal')) $('#headerCartTotal').textContent = formatPrice(cartTotals().total);
    const target = $('#drawerItems');
    if (!cart.length) {
      target.innerHTML = '<div class="empty-cart"><span>⚽</span><strong>Seu carrinho está vazio.</strong><p>Adicione as camisas que deseja consultar.</p></div>';
    } else {
      target.innerHTML = cart.map((item, index) => {
        const p = products.find(x => x.id === item.id);
        if (!p) return '';
        const unit = productPriceCents(p) + cartItemExtrasCents(item);
        const details = [
          'Tamanho: ' + esc(translateSizeLabel(item.size)),
          item.customName && item.customNumber ? 'Nome: ' + esc(item.customName) + ' · Nº: ' + esc(item.customNumber) : '',
          item.extraCustomization ? 'Personalização: ' + esc(item.extraCustomization) : ''
        ].filter(Boolean).join(' · ');
        return '<div class="cart-line"><img src="' + esc((p.images && p.images[0]) || '') + '" alt="" loading="lazy"><div class="cart-line-info"><strong>' + esc(p.name) + '</strong><small>' + details + ' · ' + item.qty + ' × ' + formatPrice(unit) + '</small><b>' + formatPrice(unit * item.qty) + '</b></div><button type="button" data-remove-index="' + index + '" aria-label="Remover do carrinho">×</button></div>';
      }).join('');
    }
    const summary = $('#cartSummary');
    const checkoutForm = $('#checkoutForm');
    if (checkoutForm) checkoutForm.hidden = cart.length === 0;
    if (summary) {
      if (!cart.length) {
        summary.innerHTML = '';
      } else {
        const totals = cartTotals();
        summary.innerHTML = '<div><span>Subtotal</span><strong>' + formatPrice(totals.subtotal) + '</strong></div>' +
          (totals.discount > 0 ? '<div class="combo-discount-line"><span>Desconto do combo</span><strong>−' + formatPrice(totals.discount) + '</strong></div>' : '') +
          (totals.extras > 0 ? '<div><span>Personalizações e tamanhos</span><strong>' + formatPrice(totals.extras) + '</strong></div>' : '') +
          (totals.couponDiscount>0 ? '<div class="combo-discount-line"><span>Cupom '+esc(appliedCoupon)+' ('+couponPercent+'%)</span><strong>−'+formatPrice(totals.couponDiscount)+'</strong></div>' : '')+
          '<div><span>Frete</span><strong class="free-shipping-value">Grátis</strong></div>' +
          '<div class="cart-total-line"><span>Total estimado</span><strong>' + formatPrice(totals.total) + '</strong></div>' +
          (totals.bundles > 0 ? '<small class="combo-note">A cada 3 camisas, o combo sai por R$ 300. Personalizações e tamanhos especiais são cobrados à parte.</small>' : '<small class="combo-note">Adicione 3 camisas para ativar o combo de R$ 300.</small>');
      }
    }
  }
  function openDrawer() { drawer.classList.add('open'); backdrop.classList.add('open'); drawer.setAttribute('aria-hidden','false'); document.body.classList.add('no-scroll'); }
  function closeDrawer() { drawer.classList.remove('open'); backdrop.classList.remove('open'); drawer.setAttribute('aria-hidden','true'); document.body.classList.remove('no-scroll'); }
  function openProduct(id) {
    const p = products.find(x => x.id === id);
    if (!p) return;
    activeProduct = p;
    const images = Array.isArray(p.images) ? p.images : [];
    $('#modalImage').innerHTML = images.length
      ? '<div class="modal-gallery">' +
          '<div class="modal-main-image"><img id="modalMainImage" src="' + esc(images[0]) + '" alt="' + esc(p.name) + '" decoding="async"></div>' +
          (images.length > 1 ? '<div class="modal-thumbnails">' + images.map((src, index) =>
            '<button type="button" data-modal-image="' + index + '" class="' + (index === 0 ? 'active' : '') + '" aria-label="Ver foto ' + (index + 1) + '"><img src="' + esc(src) + '" alt="" loading="lazy"></button>'
          ).join('') + '</div>' : '') +
        '</div>'
      : '<div class="image-placeholder modal-placeholder"><strong>' + esc(p.club) + '</strong><small>FOTOS AINDA NÃO DISPONÍVEIS</small></div>';

    $('#modalClub').textContent = p.club;
    $('#modalTitle').textContent = p.name;
    $('#modalDescription').textContent = 'Modelo ' + p.club + '. Produto sob demanda. Frete grátis para todo o Brasil. Consulte o prazo com nossa equipe.';
    const sizes = Array.isArray(p.sizes) ? p.sizes.map(translateSizeLabel) : [];
    const select = $('#modalSizeSelect');
    select.innerHTML = p.sizes?.length && !sizes.length ? '<option value="" selected disabled>Tamanho indisponível</option>' : sizes.length
      ? '<option value="" selected disabled>Selecione um tamanho</option>' + sizes.map(size => '<option value="' + esc(size) + '">' + esc(size) + '</option>').join('')
      : '<option value="A confirmar">Tamanho a confirmar com a loja</option>';
    $('#modalAddButton').disabled = Boolean(p.sizes?.length && !sizes.length);
    $('#modalQuantity').value = 1;
    $('#modalNameNumberToggle').checked = false;
    $('#modalExtraCustomizationToggle').checked = false;
    $('#modalCustomName').value = '';
    $('#modalCustomNumber').value = '';
    $('#modalExtraCustomization').value = '';
    $('#modalNameNumberFields').hidden = true;
    $('#modalExtraCustomizationFields').hidden = true;
    $('#modalCustomName').required = false;
    $('#modalCustomNumber').required = false;
    $('#modalExtraCustomization').required = false;
    $('#modalFavoriteButton').classList.toggle('is-favorite', isFavorite(p.id));
    $('#modalFavoriteButton').dataset.productId = p.id;
    $('#modalFavoriteButton').setAttribute('aria-pressed', String(isFavorite(p.id)));
    $('#modalFavoriteButton').innerHTML = isFavorite(p.id)
      ? '<span aria-hidden="true">♥</span><span data-favorite-label>SALVO NOS FAVORITOS</span>'
      : '<span aria-hidden="true">♡</span><span data-favorite-label>ADICIONAR AOS FAVORITOS</span>';
    $('.modal-footnote').textContent = 'Produto sob demanda, sem estoque próprio. O prazo de fornecimento será informado pela loja.';
    const modalBackdrop = $('#productModalBackdrop');
    modalBackdrop.classList.add('open');
    document.body.classList.add('no-scroll');
    modalBackdrop.scrollTop = 0;
    $('.modal-content', modalBackdrop).scrollTop = 0;
    updateModalPricePreview();
    $('#closeProductModal').focus({preventScroll:true});
  }
  function closeProduct() { $('#productModalBackdrop').classList.remove('open'); if (!drawer.classList.contains('open')) document.body.classList.remove('no-scroll'); activeProduct = null; }
  function addToCart(id, qty=1, size='A confirmar', options={}) {
    const normalizedSize = translateSizeLabel(size);
    const item = {
      id,
      qty: Math.min(20, qty),
      size: normalizedSize,
      customName: String(options.customName || '').trim(),
      customNumber: String(options.customNumber || '').trim(),
      extraCustomization: String(options.extraCustomization || '').trim()
    };
    const found = cart.find(x =>
      x.id === item.id &&
      translateSizeLabel(x.size) === item.size &&
      String(x.customName || '') === item.customName &&
      String(x.customNumber || '') === item.customNumber &&
      String(x.extraCustomization || '') === item.extraCustomization
    );
    if (found) found.qty = Math.min(20, found.qty + item.qty);
    else cart.push(item);
    saveCart();
    toastMsg('Produto adicionado ao carrinho.');
  }
  function addActiveProduct() {
    if (!activeProduct) return;
    const qty = Math.max(1, Math.min(10, parseInt($('#modalQuantity').value,10) || 1));
    const size = translateSizeLabel($('#modalSizeSelect').value);
    if (!size || size === 'A confirmar' && $('#modalSizeSelect').value === '') {
      toastMsg('Selecione um tamanho para continuar.');
      $('#modalSizeSelect').focus();
      return;
    }
    const customName = $('#modalNameNumberToggle').checked ? $('#modalCustomName').value.trim() : '';
    const customNumber = $('#modalNameNumberToggle').checked ? $('#modalCustomNumber').value.trim() : '';
    const extraCustomization = $('#modalExtraCustomizationToggle').checked ? $('#modalExtraCustomization').value.trim() : '';
    if ($('#modalNameNumberToggle').checked && (!customName || !customNumber)) {
      toastMsg('Informe o nome e o número para personalizar.');
      (!customName ? $('#modalCustomName') : $('#modalCustomNumber')).focus();
      return;
    }
    if ($('#modalExtraCustomizationToggle').checked && !extraCustomization) {
      toastMsg('Descreva a personalização adicional.');
      $('#modalExtraCustomization').focus();
      return;
    }
    addToCart(activeProduct.id, qty, size, { customName, customNumber, extraCustomization });
    closeProduct();
  }
  function openWhatsApp(message) { const number = (config.whatsappNumber || '').replace(/\D/g,''); if (!number) { toastMsg('WhatsApp ainda não configurado. Veja js/config.js.'); return; } window.open('https://wa.me/' + number + '?text=' + encodeURIComponent(message), '_blank', 'noopener'); }
  function contactMessage() { openWhatsApp('Olá! Gostaria de consultar os modelos da Boleiro LV Mantos.'); }
  const mpButton=$('#mpCheckoutButton'),mpStatus=$('#mpCheckoutStatus');
  const couponInput=$('#affiliateCoupon'),couponStatus=$('#affiliateCouponStatus'),couponApply=$('#affiliateCouponApply');
  couponInput.addEventListener('input',()=>{couponRequest++;appliedCoupon='';couponStatus.textContent='';updateCart();});
  couponInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();couponApply.click();}});
  couponApply.addEventListener('click',async()=>{
    const seq=++couponRequest,code=couponInput.value.trim().toUpperCase();
    appliedCoupon='';updateCart();
    if(!code){couponStatus.textContent='Cupom removido.';return;}
    if(!cart.length||cartTotals().discount>0){couponStatus.textContent='Cupom não cumulativo com o desconto do combo.';return;}
    if(!/^[A-Z0-9_-]{3,32}$/.test(code)){couponStatus.textContent='Cupom inválido.';return;}
    couponApply.disabled=true;couponStatus.textContent='Validando cupom…';
    try{
      const r=await fetch('/api/mercadopago/coupon?code='+encodeURIComponent(code),{cache:'no-store'});
      const d=await r.json();if(!r.ok||d.code!==code||![5,10].includes(d.discount_percent))throw Error(d.error||'Cupom inválido.');
      if(seq!==couponRequest)return;
      if(!cart.length||cartTotals().discount>0)throw Error('Cupom não cumulativo com o desconto do combo.');
      appliedCoupon=code;couponPercent=d.discount_percent;couponInput.value=code;couponStatus.textContent='Desconto de '+couponPercent+'% previsto. O CPF será conferido ao iniciar o pagamento.';updateCart();
    }catch(e){if(seq===couponRequest)couponStatus.textContent=e.message||'Não foi possível validar o cupom.';}finally{couponApply.disabled=false;}
  });
  let paymentAttempt=null,paymentEnabled=false;
  fetch('/api/mercadopago/status',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(s=>{
    paymentEnabled=s.enabled===true;mpButton.disabled=!paymentEnabled;
    mpStatus.textContent=paymentEnabled?'':'Pagamento online temporariamente indisponível.';
  }).catch(()=>{mpButton.disabled=true;mpStatus.textContent='Pagamento online temporariamente indisponível.';});
  $('#checkoutForm').addEventListener('submit',async(event)=>{
    event.preventDefault();
    if(!paymentEnabled||mpButton.disabled)return;
    const form=$('#checkoutForm');if(!cart.length||!form.reportValidity())return;
    const d=new FormData(form),delivery={name:String(d.get('customerName')||''),cpf:String(d.get('cpf')||''),address:String(d.get('address')||''),city:String(d.get('city')||''),state:String(d.get('state')||''),cep:String(d.get('cep')||'')};
    if(!validCPF(delivery.cpf)){mpStatus.textContent='Confira o CPF.';return;}
    const items=cart.map(i=>({id:i.id,qty:i.qty,size:i.size,customName:i.customName||'',customNumber:i.customNumber||'',extraCustomization:i.extraCustomization||''}));
    const payload={items,total:cartTotals().total,delivery,...(appliedCoupon?{coupon:appliedCoupon}:{})};
    const cartSnapshot=window.BOLEIRO_CART_PAYMENT?.capture();
    mpButton.disabled=true;mpStatus.textContent='Preparando pagamento seguro…';
    try{
      const session=await window.BOLEIRO_AUTH.auth.getSession();const token=session.data.session?.access_token;
      if(!token){mpStatus.textContent='Entre em Minha conta para pagar online.';return;}
      const fingerprint=JSON.stringify(payload);if(!paymentAttempt||paymentAttempt.fingerprint!==fingerprint)paymentAttempt={id:crypto.randomUUID(),fingerprint};
      const res=await fetch('/api/mercadopago/checkout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({id:paymentAttempt.id,...payload})});
      const result=await res.json();
      if(!res.ok&&result.reason==='coupon_cpf_used'&&appliedCoupon===payload.coupon&&appliedCoupon){
        appliedCoupon='';couponRequest++;couponInput.value='';updateCart();
        couponStatus.textContent='Cupom removido. Confira o total antes de continuar.';
      }
      if(!res.ok)throw Error(result.error||'Pagamento indisponível.');
      const dest=new URL(result.checkout_url);if(dest.protocol!=='https:'||dest.hostname!=='www.mercadopago.com.br')throw Error('Endereço de pagamento inválido.');
      if(result.id!==paymentAttempt.id)throw Error('Identificação do pedido inválida.');
      window.BOLEIRO_CART_PAYMENT?.remember(result.id,session.data.session.user.id,cartSnapshot);
      location.assign(dest.href);
    }catch(e){mpStatus.textContent=e.message||'Não foi possível abrir o pagamento.';}finally{mpButton.disabled=!paymentEnabled;}
  });
  document.addEventListener('click', e => {
    const favoriteButton = e.target.closest('[data-favorite]');
    if (favoriteButton) { e.preventDefault(); e.stopPropagation(); toggleFavorite(favoriteButton.dataset.favorite); return; }
    const modalImageButton = e.target.closest('[data-modal-image]');
    if (modalImageButton) {
      const p = activeProduct;
      const index = Number(modalImageButton.dataset.modalImage);
      const src = p && p.images && p.images[index];
      if (src) {
        $('#modalMainImage').src = src;
        $$('.modal-thumbnails button').forEach((button, i) => button.classList.toggle('active', i === index));
      }
      return;
    }
    const addButton = e.target.closest('[data-add-card]');
    if (addButton) { addToCart(addButton.dataset.addCard, 1); return; }
    const detailButton = e.target.closest('[data-open]');
    if (detailButton) { e.preventDefault(); openProduct(detailButton.dataset.open); return; }
    const typeLink = e.target.closest('[data-type-link]');
    if (typeLink) {
      e.preventDefault();
      selectCatalog('all', typeLink.dataset.typeLink);
      return;
    }
    const clubLink = e.target.closest('[data-club-link]');
    if (clubLink) {
      e.preventDefault();
      selectCatalog(clubLink.dataset.clubLink, 'all');
      return;
    }
    const homeSearch = e.target.closest('[data-home-search]');
    if (homeSearch) {
      e.preventDefault();
      const query = homeSearch.dataset.homeSearch || '';
      selectCatalog('all', query === 'retro' ? 'retro' : 'all', query === 'retro' ? '' : query);
      return;
    }
    const catalogLink = e.target.closest('a[href="#camisas"]');
    if (catalogLink) {
      e.preventDefault();
      selectCatalog('all', 'all');
      return;
    }
    const carouselNav = e.target.closest('[data-carousel-index]');
    if (carouselNav) {
      e.preventDefault();
      const viewport = $('#highlightsViewport');
      const slides = $('#highlightsTrack')?.children;
      const target = slides?.[Number(carouselNav.dataset.carouselIndex)];
      if (viewport && target) {
        const left = viewport.scrollLeft + target.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
        viewport.scrollTo({ left, behavior: 'smooth' });
      }
      $('#inicio')?.scrollIntoView({behavior:'smooth', block:'start'});
    }
  });
  $('#drawerItems').addEventListener('click', e => {
    const button = e.target.closest('[data-remove-index]');
    if (!button) return;
    const index = Number(button.dataset.removeIndex);
    if (!Number.isInteger(index) || index < 0 || index >= cart.length) return;
    cart.splice(index, 1);
    saveCart();
    toastMsg('Produto removido do carrinho.');
  });
  $('#clubMenuToggle').addEventListener('click', () => {
    const menu = $('#clubMenu');
    const open = menu.classList.toggle('open');
    $('#clubMenuToggle').setAttribute('aria-expanded', String(open));
    if(open){ $('#mainNav').classList.remove('open'); $('#menuToggle').setAttribute('aria-expanded','false'); }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('.nav-club-dropdown')) return;
    $('#clubMenu').classList.remove('open');
    $('#clubMenuToggle').setAttribute('aria-expanded', 'false');
  });
  clubFilters.addEventListener('click', e => {
    const b = e.target.closest('[data-filter]');
    if (!b || b.disabled) return;
    e.preventDefault();
    selectCatalog(b.dataset.filter, 'all');
  });
  function applySearch(value) {
    const query = String(value || '');
    search.value = query;
    if (headerSearch) headerSearch.value = query;
    currentPage = 1;
    renderProducts();
  }
  search.addEventListener('input', () => applySearch(search.value));
  $('#headerSearchForm').addEventListener('submit', e => {
    e.preventDefault();
    applySearch(search.value);
    goToCatalog();
  });
  sort.addEventListener('change', () => { currentPage = 1; renderProducts(); });
  $('#catalogClubFilter').addEventListener('change', e => {
    selectCatalog(e.target.value, activeTypeFilter, search.value);
  });
  $('#shirtTypeFilter').addEventListener('change', e => {
    selectCatalog(activeFilter, e.target.value, search.value);
  });
  pagination.addEventListener('click', e => {
    const b=e.target.closest('[data-page]');
    if(!b||b.disabled)return;
    currentPage=Number(b.dataset.page)||1;
    renderProducts();
    goToCatalog();
  });
  $('#openCart').addEventListener('click', openDrawer); $('#closeCart').addEventListener('click', closeDrawer); backdrop.addEventListener('click', closeDrawer);
  $('#closeProductModal').addEventListener('click', closeProduct); $('#productModalBackdrop').addEventListener('click', e => { if (e.target.id === 'productModalBackdrop') closeProduct(); });
  $('#modalAddButton').addEventListener('click', addActiveProduct);
  $('#modalSizeSelect').addEventListener('change', updateModalPricePreview);
  $('#modalNameNumberToggle').addEventListener('change', e => {
    const visible = e.target.checked;
    $('#modalNameNumberFields').hidden = !visible;
    $('#modalCustomName').required = visible;
    $('#modalCustomNumber').required = visible;
    updateModalPricePreview();
  });
  $('#modalExtraCustomizationToggle').addEventListener('change', e => {
    const visible = e.target.checked;
    $('#modalExtraCustomizationFields').hidden = !visible;
    $('#modalExtraCustomization').required = visible;
    updateModalPricePreview();
  });
  $('#modalFavoriteButton').addEventListener('click', () => { if (activeProduct) toggleFavorite(activeProduct.id); });
  $('#qtyMinus').addEventListener('click', () => $('#modalQuantity').value = Math.max(1, (parseInt($('#modalQuantity').value,10) || 1) - 1));
  $('#qtyPlus').addEventListener('click', () => $('#modalQuantity').value = Math.min(10, (parseInt($('#modalQuantity').value,10) || 1) + 1));
  $('#clearCart').addEventListener('click', () => { cart = []; saveCart(); toastMsg('Carrinho esvaziado.'); });
  $('#checkoutCpf').addEventListener('input', e => { e.target.value = maskCPF(e.target.value); });
  $('#checkoutCep').addEventListener('input', e => { e.target.value = maskCEP(e.target.value); });
  $('#checkoutState').addEventListener('input', e => { e.target.value = e.target.value.replace(/[^a-z]/gi,'').slice(0,2).toUpperCase(); });
  $$('[data-contact]').forEach(b => b.addEventListener('click', contactMessage));
  $('#year').textContent = new Date().getFullYear();
  $('#menuToggle').addEventListener('click', () => { const nav = $('#mainNav'); const open = nav.classList.toggle('open'); $('#menuToggle').setAttribute('aria-expanded', String(open)); $('#clubMenu').classList.remove('open'); $('#clubMenuToggle').setAttribute('aria-expanded','false'); });
  $$('#mainNav a').forEach(a => a.addEventListener('click', closeCatalogMenus));
  document.addEventListener('click', e => { if (!e.target.closest('#mainNav')) closeCatalogMenus(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeDrawer(); closeProduct(); closeCatalogMenus(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.product-image[data-open]')) {
      e.preventDefault();
      openProduct(e.target.dataset.open);
    }
  });

  function renderHomeShelves() {
    const launch = $('#launchGrid'), featured = $('#featuredGrid');
    if (launch) {
      launch.innerHTML = products.filter(p => p.images.length && p.categories.includes('current') && !p.categories.includes('shorts')).sort((a,b) => Number(b.supplierAlbumId)-Number(a.supplierAlbumId)).slice(0,5).map(productCardMarkup).join('');
      bindCardImageMotion(launch);
    }
    if (featured) {
      const ids = ['252131982','266267914','266278775','263911414','266268038'];
      featured.innerHTML = ids.map(id => visibleProducts().find(p => p.supplierAlbumId === id)).filter(Boolean).map(productCardMarkup).join('');
      bindCardImageMotion(featured);
    }
  }
  function syncCatalogVisibility() {
    const catalog = $('#camisas');
    if (!catalog) return;
    showFavorites(location.hash === '#favoritos');
    catalog.hidden = location.hash !== '#camisas';
    if (!catalog.hidden) goToCatalog();
  }
  $('#favoritesLink').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== '#favoritos') history.pushState(null, '', '#favoritos');
    syncCatalogVisibility();
  });
  window.addEventListener('storage', event => {
    if (event.key === 'boleiro_lv_favorites' || event.key === null) {
      favorites = loadFavorites();
      syncFavoriteButtons();
    }
  });
  window.addEventListener('hashchange', syncCatalogVisibility);
  window.addEventListener('popstate', syncCatalogVisibility);
  renderClubFilters(); renderProducts(); renderHomeShelves(); initHomeCarousel(); updateCart(); syncFavoriteButtons();
  syncCatalogVisibility();
  function reloadLocalCart(){if(window.STORE_CATALOG_UNAVAILABLE)return;cart=loadCart();updateCart();}
  window.addEventListener('boleiro:cart-paid',()=>{reloadLocalCart();toastMsg('Pagamento confirmado. Carrinho esvaziado.');});
  window.addEventListener('storage',e=>{if(e.key==='boleiro_lv_list'||e.key===null)reloadLocalCart();});
  const reconcilePaidCart=()=>window.BOLEIRO_CART_PAYMENT?.reconcile();
  window.addEventListener('pageshow',e=>{if(e.persisted)reloadLocalCart();reconcilePaidCart();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){reloadLocalCart();reconcilePaidCart();}});
  reconcilePaidCart();
  setInterval(()=>{if(document.visibilityState==='visible')reconcilePaidCart();},30000);
})();