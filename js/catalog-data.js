/* Supabase is the source of truth; legacy data supplies localized names for unchanged imports. */
(function(){
  const client=window.BOLEIRO_AUTH;
  const old=new Map((window.STORE_PRODUCTS||[]).map(p=>[p.id,p]));
  const fields='id,club_id,name,supplier_album_id,price_cents,active,sort_order,clubs(name,state),product_categories(category_id),product_images(position,path),product_variants(size,stock)';
  function mapProduct(p){
    const original=old.get(p.id);
    const variants=p.product_variants||[];
    const sizes=variants.map(v=>v.size).sort((a,b)=>{
      const order=['PP','P','M','G','GG','XGG','XXG','XXXG'];
      return (order.indexOf(a)<0?99:order.indexOf(a))-(order.indexOf(b)<0?99:order.indexOf(b))||a.localeCompare(b,'pt-BR',{numeric:true});
    });
    return {id:p.id,name:original&&p.name===original.supplierTitle?original.name:p.name,
      supplierTitle:original?.supplierTitle||p.name,club:p.clubs?.name||'Outros',clubKey:p.club_id||'',state:p.clubs?.state||'',
      supplierAlbumId:p.supplier_album_id,price:p.price_cents,order:p.sort_order,available:null,
      categories:(p.product_categories||[]).map(c=>c.category_id),images:(p.product_images||[]).sort((a,b)=>a.position-b.position).map(x=>x.path?.trim()).filter(Boolean),
      sizes,stockBySize:Object.fromEntries(variants.map(v=>[v.size,v.stock]))};
  }
  window.BOLEIRO_CATALOG_MAP=mapProduct;
  window.BOLEIRO_CATALOG_FIELDS=fields;
  async function readAll(query){
    const rows=[];
    for(let from=0;;from+=100){
      const {data,error}=await query().range(from,from+99);
      if(error)throw error;
      rows.push(...data);
      if(data.length<100)return rows;
    }
  }
  window.BOLEIRO_READ_ALL=readAll;
  if(!document.getElementById('productGrid'))return;
  window.STORE_CATALOG_READY=(async()=>{
    const status=document.getElementById('catalogLoadStatus');
    try{
      if(!client)throw Error('Login indisponível');
      const [rows,clubs]=await Promise.all([readAll(()=>client.from('products').select(fields).eq('active',true).order('sort_order').order('id')),readAll(()=>client.from('clubs').select('id,name').order('name'))]);
      window.STORE_PRODUCTS=rows.map(mapProduct);
      window.STORE_CLUBS=clubs.map(c=>[c.id,c.name]);
      if(status){status.textContent='';status.hidden=true;}
    }catch{
      window.STORE_PRODUCTS=[];window.STORE_CATALOG_UNAVAILABLE=true;
      if(status)status.textContent='Não foi possível carregar o catálogo atualizado. Tente recarregar a página.';
    }
  })();
})();
