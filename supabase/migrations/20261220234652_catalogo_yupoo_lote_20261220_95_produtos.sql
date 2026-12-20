insert into public.clubs(id,name,state) values ('portugal','Seleção Portuguesa','Seleções'),
('argentina','Seleção Argentina','Seleções'),
('alemanha','Seleção Alemã','Seleções'),
('espanha','Seleção Espanhola','Seleções'),
('panama','Seleção Panamenha','Seleções'),
('inglaterra','Seleção Inglesa','Seleções'),
('mexico','Seleção Mexicana','Seleções'),
('noruega','Seleção Norueguesa','Seleções'),
('costa-do-marfim','Seleção da Costa do Marfim','Seleções'),
('franca','Seleção Francesa','Seleções'),
('japao','Seleção Japonesa','Seleções'),
('real-madrid','Real Madrid','Espanha'),
('barcelona','Barcelona','Espanha'),
('bayern','Bayern de Munique','Alemanha'),
('liverpool','Liverpool','Inglaterra'),
('psg','PSG','França'),
('milan','Milan','Itália'),
('inter-de-milao','Inter de Milão','Itália'),
('inter-miami','Inter Miami','Estados Unidos') on conflict(id) do nothing;
insert into public.categories(id,name) values ('national','Seleções') on conflict(id) do nothing;
insert into public.product_categories(product_id,category_id)
select id,'national' from public.products where club_id='brasil' and not exists(select 1 from public.product_categories where product_id=products.id and category_id='shorts') on conflict do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('catalogo-produtos','catalogo-produtos',true,25000000,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
create policy "catalogo_produtos_admin_upload" on storage.objects for insert to authenticated with check (
 bucket_id='catalogo-produtos' and name ~ '^lote-20261220/[0-9]+/[0-9]{3}\.(jpg|png|webp)$'
 and exists(select 1 from public.store_admins a where a.user_id=(select auth.uid()))
);
create policy "catalogo_produtos_admin_inspect" on storage.objects for select to authenticated using (
 bucket_id='catalogo-produtos' and exists(select 1 from public.store_admins a where a.user_id=(select auth.uid()))
);
do $$
declare item record; pos integer; k integer; cat text; size text; sizes text[]; start_order integer; idx integer:=0;
begin
 select coalesce(max(sort_order),0) into start_order from public.products;
 for item in select * from (values ('252116143','real-madrid','Camisa Real Madrid 2020/21 II Versão Jogador Retrô','r','6','jjjjjjjj'),
('252116227','barcelona','Camisa Barcelona 2007/08 I Versão Jogador Retrô','r','-','jjjjjjj'),
('252117408','real-madrid','Camisa Real Madrid 2006/07 Versão Jogador Retrô I','r','-','jjjjjjjj'),
('252129307','portugal','Camisa Seleção Portuguesa 2000 I Retrô','rn','5','jjjjjjj'),
('252129351','portugal','Camisa Seleção Portuguesa 2012 I Manga Longa Versão Jogador Retrô','rn','-','jjjjjjj'),
('252129357','portugal','Camisa Seleção Portuguesa 2012 I Versão Jogador Retrô','rn','6','jjjjjjj'),
('252129387','portugal','Camisa Seleção Portuguesa 2022 II Versão Jogador','cn','-','jjjjjjj'),
('252129390','portugal','Camisa Seleção Portuguesa 2022 I Versão Jogador','cn','6','jjjjjjj'),
('252129410','portugal','Camisa Seleção Portuguesa 2010 II Versão Jogador Retrô','rn','6','jjjjjjj'),
('252129414','portugal','Camisa Seleção Portuguesa 2010 I Versão Jogador Retrô','rn','6','jjjjjjj'),
('252129425','portugal','Camisa Seleção Portuguesa 2010 I Manga Longa Versão Jogador Retrô','rn','-','jjjjjjj'),
('252129441','portugal','Camisa Seleção Portuguesa 2014 I Versão Jogador Retrô','rn','-','jjjjjjj'),
('252129451','portugal','Camisa Seleção Portuguesa 2002 I Retrô','rn','5','jjjjjj'),
('252130729','argentina','Camisa Seleção Argentina 2006 II Versão Jogador Retrô','rn','6','jjjjjjjjj'),
('252130748','argentina','Camisa Seleção Argentina 1994 II Versão Jogador Retrô','rn','6','jjjjjj'),
('252130753','argentina','Camisa Seleção Argentina 1994 I Versão Jogador Retrô','rn','6','jjjjjj'),
('252130805','alemanha','Camisa Seleção Alemã 2014 I Versão Jogador Retrô','rn','6','jjjjjjjj'),
('252137961','inter-miami','Camisa Inter Miami 26/27 II','c','-','jjjjjjjj'),
('252138066','inter-miami','Kit Inter Miami 26/27 II Infantil','ck','-','jjjjjjjjjjj'),
('252139449','inter-miami','Camisa Inter Miami 26/27 II Versão Jogador','c','-','jjjjjjjjjj'),
('252140701','inter-miami','Camisa Inter Miami 26/27 Edição Especial Rosa e Branca Versão Jogador','c','-','jjjjjjjjj'),
('252141476','barcelona','Camisa Barcelona 26/27 I Feminina','cw','-','jjjjjjjj'),
('252141538','argentina','Camisa Seleção Argentina 2026 I Feminina Cropped','cwn','-','jjjjjjjj'),
('252141542','argentina','Camisa Seleção Argentina 2026 II Feminina Cropped','cwn','-','jjjjjjjj'),
('252141614','alemanha','Camisa Seleção Alemã 2026 I Feminina Cropped','cwn','-','jjjjjjj'),
('252141638','panama','Camisa Seleção Panamenha 2026 I Feminina','cwn','-','jjjjjjjj'),
('252141641','portugal','Camisa Seleção Portuguesa 2026 I Feminina Cropped','cwn','-','jjjjjjjj'),
('252141846','inglaterra','Camisa Seleção Inglesa 2026 I Feminina','cwn','-','jjjjjjj'),
('252142134','espanha','Camisa Seleção Espanhola 2026 I Feminina Cropped','cwn','-','pp'),
('252142628','espanha','Camisa Seleção Espanhola 2026 II Bicampeã','cn','7','jjpppppppp'),
('252142633','espanha','Kit Seleção Espanhola 2026 II Bicampeã Infantil','ckn','16-28','jjpppppppp'),
('252142640','espanha','Camisa Seleção Espanhola 2026 II Bicampeã Versão Jogador','cn','7','jjpppppppp'),
('252142647','espanha','Camisa Seleção Espanhola 2026 I Bicampeã','cn','7','jjjpppppppppppppp'),
('252142651','espanha','Kit Seleção Espanhola 2026 I Bicampeã Infantil','ckn','16-28','jjjpppppppp'),
('252142653','espanha','Camisa Seleção Espanhola 2026 I Bicampeã Versão Jogador','cn','7','jjjpppppppppppppp'),
('252142657','espanha','Camisa Seleção Espanhola 2026 II Bicampeã Feminina','cwn','5','jjpppppppp'),
('252142664','espanha','Camisa Seleção Espanhola 2026 I Bicampeã Feminina','cwn','5','jjjpppppppp'),
('252142669','espanha','Camisa Seleção Espanhola 2026 I Bicampeã Manga Longa','cn','6','jjpppppppppppppp'),
('252142679','espanha','Camisa Seleção Espanhola 2026 I Bicampeã Manga Longa Versão Jogador','cn','-','ppppppjjpppppppp'),
('252142710','espanha','Camisa Seleção Espanhola 2026 II Bicampeã Manga Longa','cn','6','jppppjpppp'),
('252142716','espanha','Camisa Seleção Espanhola 2026 II Bicampeã Manga Longa Versão Jogador','cn','-','jppppppppj'),
('252143829','espanha','Kit Seleção Espanhola 2026 Versão Jogador Treino Infantil - Azul','ckn','-','jjjjjjjjj'),
('253616833','inter-miami','Camisa Inter Miami 26/27 III Versão Jogador','c','-','jj'),
('256254077','inter-miami','Camisa Inter Miami 26/27 III','c','-','jjjjjjjjj'),
('261452650','inter-miami','Kit Inter Miami 26/27 I Infantil','ck','-','jj'),
('261452651','inter-miami','Camisa Inter Miami 26/27 I Feminina','cw','-','jj'),
('261452870','inter-miami','Camisa Inter Miami 27/28 II Versão Jogador','c','-','jj'),
('263910994','bayern','Camisa Bayern de Munique 16/17 I Retrô','r','5','jj'),
('263911088','inter-de-milao','Kit Inter de Milão 26/27 Terceira Infantil','ck','16-28','jj'),
('263911125','mexico','Camisa Seleção Mexicana 2026 x Willy Chavarria AO (Com Nome e Número) Verde','cn','-','jj'),
('263911186','noruega','Camisa Seleção Norueguesa 2026 Preta (Com Nome Haaland #9) Edição Especial','cn','-','jj'),
('263911194','portugal','Camisa Seleção Portuguesa 2026 Preta Edição Especial','cn','7','jj'),
('263911249','espanha','Camisa Seleção Espanhola 2026 x Spiderman Preta Edição Especial','cn','5','jj'),
('263911298','argentina','Kit Seleção Argentina 26/27 Azul Escuro Edição Comemorativa Infantil','ckn','-','jj'),
('263911302','argentina','Camisa Seleção Argentina 2026 Verde Escuro Edição Aniversário Versão Jogador','cn','-','jjjjjjjjj'),
('263911325','barcelona','Kit Barcelona × GOLF WANG 26/27 Azul Infantil','ck','16-28','jj'),
('263911438','costa-do-marfim','Camisa Seleção da Costa do Marfim 26/27 Laranja Edição Especial','cn','5','jj'),
('263911524','real-madrid','Camisa Real Madrid 26/27 Preta Goleiro Versão Jogador','c','-','jj'),
('263911528','real-madrid','Camisa Real Madrid 26/27 Preta Edição Especial Versão Jogador','c','-','jj'),
('263911529','real-madrid','Camisa Real Madrid 26/27 Verde Pré-jogo Treino Versão Jogador','c','-','jj'),
('263911533','real-madrid','Camisa Real Madrid 26/27 Verde Treino Versão Jogador','c','-','jj'),
('263911539','real-madrid','Camisa Real Madrid 26/27 Branca Edição Especial Versão Jogador','c','-','jj'),
('263911567','espanha','Camisa Seleção Espanhola 2026 Bicampeã Edição Especial Vermelha Feminina','cwn','5','jjjjjjjj'),
('266267766','milan','Camisa Milan 27/28 II Pré-jogo','c','7','jj'),
('266267773','milan','Camisa Milan 27/28 I Pré-jogo','c','7','jj'),
('266267853','bayern','Camisa Bayern de Munique 27/28 Terceira Pré-jogo','c','7','jj'),
('266268052','inter-de-milao','Camisa Inter de Milão 27/28 I Pré-jogo','c','7','jj'),
('266268157','barcelona','Kit Barcelona 26/27 Ciano Dragão Infantil','ck','16-28','jj'),
('266268161','barcelona','Kit Barcelona 26/27 Rosa Dragão Infantil','ck','16-28','jj'),
('266268164','barcelona','Kit Barcelona 26/27 Vermelha Dragão Infantil','ck','16-28','jj'),
('266268167','barcelona','Kit Barcelona 27/28 II Infantil','ck','16-30','jj'),
('266268171','barcelona','Kit Barcelona 27/28 I Pré-jogo Infantil','ck','16-28','jj'),
('266268175','barcelona','Kit Barcelona x GOLF WANG 26/27 I Infantil','ck','16-28','jj'),
('266268302','mexico','Camisa Seleção Mexicana 26/27 Verde Escuro Edição Especial Versão Jogador Manga Longa','cn','7','jj'),
('266268835','bayern','Camisa Bayern de Munique 1994 I Retrô','r','5','jj'),
('266268869','inter-miami','Camisa Inter Miami x GTA VI Leonida 26/27 Rosa Versão Jogador Edição Especial','c','5','jj'),
('266268939','psg','Camisa PSG 26/27 Global Red Energy Versão Jogador','c','6','jj'),
('266268943','psg','Camisa PSG 26/27 Pink Beam Energy Versão Jogador','c','6','jj'),
('266269063','barcelona','Camisa Barcelona x GOLF WANG 26/27 Ciano Colaboração','c','7','jj'),
('266269066','bayern','Camisa Bayern de Munique 26/27 Terceira Versão Jogador Manga Longa','c','6','jj'),
('266269068','bayern','Camisa Bayern de Munique 26/27 Branca Edição Especial','c','7','jj'),
('266269089','franca','Camisa Seleção Francesa 2002 II Retrô','rn','5','jj'),
('266269091','inter-de-milao','Camisa Inter de Milão 26/27 Preta Treino','c','7','jj'),
('266269094','inter-de-milao','Camisa Inter de Milão 26/27 Terceira Manga Longa','c','7','jj'),
('266269132','psg','Camisa PSG 26/27 Roxa Edição Especial','c','7','jj'),
('266269136','psg','Camisa PSG 26/27 Terceira Manga Longa','c','7','jj'),
('266269139','psg','Camisa PSG 27/28 Vermelha Treino','c','5','jj'),
('266269151','real-madrid','Camisa Real Madrid x Y-3 Preta Edição Especial','c','7','jj'),
('266269260','japao','Camisa Seleção Japonesa 26/27 Preta Bushido','cn','5','j'),
('266278748','liverpool','Kit Liverpool 26/27 Edição Especial Preta Infantil','ck','16-28','jj'),
('266278756','manchester-city','Camisa Manchester City 26/27 I Bordada (Com Número #9)','c','5','jj'),
('266278787','portugal','Camisa Seleção Portuguesa 2014 II Manga Longa Retrô','rn','6','jj'),
('266278788','portugal','Camisa Seleção Portuguesa 2014 II Retrô','rn','6','jj'),
('266278808','real-madrid','Camisa Real Madrid 24/25 Roxa Edição Especial','c','5','jj'),
('266279192','manchester-city','Camisa Manchester City 26/27 Preta Comemorativa Ano da Ovelha','c','-','jj')) as v(aid,club,title,cats,grade,extensions) loop
  if exists(select 1 from public.products where id='album-'||item.aid or supplier_album_id=item.aid) then raise exception 'Duplicate existing album %',item.aid; end if;
  idx:=idx+1;
  insert into public.products(id,club_id,name,supplier_album_id,price_cents,active,sort_order)
  values('album-'||item.aid,item.club,item.title,item.aid,null,false,start_order+idx);
  for k in 1..length(item.cats) loop
   cat:=case substr(item.cats,k,1) when 'c' then 'current' when 'r' then 'retro' when 'k' then 'kids' when 'w' then 'women' when 'n' then 'national' end;
   insert into public.product_categories(product_id,category_id) values('album-'||item.aid,cat);
  end loop;
  if item.grade='-' then sizes:=array[]::text[];
  elsif item.grade like '%-%' then select array_agg(n::text order by n) into sizes from generate_series(split_part(item.grade,'-',1)::integer,split_part(item.grade,'-',2)::integer,2) n;
  else sizes:=(array['P','M','G','GG','XGG','XXG','XXXG'])[1:item.grade::integer]; end if;
  foreach size in array sizes loop
   insert into public.product_variants(product_id,size,stock) values('album-'||item.aid,size,null);
  end loop;
  for pos in 1..length(item.extensions) loop
   insert into public.product_images(product_id,position,path)
   values('album-'||item.aid,pos,'https://gmmnfmaoyidnwxeknwvl.supabase.co/storage/v1/object/public/catalogo-produtos/lote-20261220/'||item.aid||'/'||lpad(pos::text,3,'0')||case substr(item.extensions,pos,1) when 'j' then '.jpg' when 'p' then '.png' when 'w' then '.webp' end);
  end loop;
 end loop;
end $$;
create or replace function public.erp_publish_yupoo_product(p_id text)
returns text language plpgsql security invoker set search_path='' as $$
declare p public.products%rowtype; prefix constant text := 'https://gmmnfmaoyidnwxeknwvl.supabase.co/storage/v1/object/public/catalogo-produtos/'; expected_prefix text;
begin
 if not exists(select 1 from public.store_admins a where a.user_id=(select auth.uid())) then raise exception 'admin_required' using errcode='42501'; end if;
 select * into p from public.products where id=p_id for update;
 if not found or p.archived_at is not null or p.supplier_album_id is null or p.id<>'album-'||p.supplier_album_id then raise exception 'product_unavailable'; end if;
 expected_prefix:=prefix||'lote-20261220/'||p.supplier_album_id||'/';
 if not exists(select 1 from public.product_images i where i.product_id=p_id)
  or exists(select 1 from public.product_images i where i.product_id=p_id and (
   left(i.path,length(expected_prefix))<>expected_prefix or not exists (
    select 1 from storage.objects o where o.bucket_id='catalogo-produtos' and o.name=substr(i.path,length(prefix)+1)
      and coalesce((o.metadata->>'size')::bigint,0)>0
   )
  )) then raise exception 'photos_not_uploaded'; end if;
 update public.products set active=true where id=p_id;
 return p_id;
end $$;
revoke all on function public.erp_publish_yupoo_product(text) from public,anon,authenticated;
grant execute on function public.erp_publish_yupoo_product(text) to authenticated;
