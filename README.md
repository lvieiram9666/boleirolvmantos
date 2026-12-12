# Boleiro LV Mantos — site inicial

Site estático responsivo, preparado para ser enviado a um repositório GitHub e publicado depois no Cloudflare Pages ou GitHub Pages. **Este pacote não cria contas, não registra domínio, não registra marca e não publica o site.**

## O que já funciona

- Página inicial com a identidade visual Boleiro LV Mantos.
- Catálogo com 13 camisas/clubes da seleção inicial.
- Busca por clube, filtros por estado e ordenação.
- Detalhe de produto e lista de interesse com quantidades.
- Lista salva no navegador (`localStorage`).
- Montagem de mensagem para consulta via WhatsApp quando o número for configurado.
- Layout responsivo para celular e computador.

## Sobre a seleção dos 13 clubes

Para montar uma seleção objetiva de 13 clubes sem inventar um ranking atual de torcida ou desempenho, o catálogo inicial usa os 13 clubes fundadores do chamado Clube dos 13, associação criada em 1987: Atlético-MG, Bahia, Botafogo, Corinthians, Cruzeiro, Flamengo, Fluminense, Grêmio, Internacional, Palmeiras, Santos, São Paulo e Vasco. Isso é uma referência histórica para organizar a primeira versão, **não uma afirmação de que sejam hoje os 13 maiores por torcida, receita ou desempenho**.

Referência histórica: artigo acadêmico no Ludopédio (FULIA/UFMG), “Protagonistas e coadjuvantes – um olhar para o desempenho de clubes no Campeonato Brasileiro (2010–2019)”: https://ludopedio.org.br/arquibancada/protagonistas-e-coadjuvantes-um-olhar-para-o-desempenho-de-clubes-no-campeonato-brasileiro-da-serie-a-2010-2019/

## Antes de divulgar a loja

1. Abra `js/config.js`.
2. Preencha `whatsappNumber` com DDI + DDD + número, somente dígitos. Exemplo de formato: `5521999999999`.
3. Preencha `instagramUrl` e `email`, se já tiver esses canais.
4. Abra `js/products.js` e atualize cada camisa com:
   - `price`: valor numérico, por exemplo `129.90`;
   - `sizes`: tamanhos realmente fornecidos, por exemplo `['P','M','G','GG']`;
   - `available`: `true`, `false` ou `null` se ainda não confirmado;
   - `description`: modelo/versão corretos;
   - `image`: caminho da foto real do fornecedor, se tiver autorização para utilizá-la.
5. Substitua as ilustrações genéricas em `assets/camisas/` por fotos reais autorizadas. O catálogo está marcado como ilustrativo para não induzir o cliente a pensar que as imagens são o produto exato.
6. Revise prazos, frete, política de troca/devolução, atendimento, emissão fiscal e procedência/licenciamento dos produtos com o fornecedor antes de aceitar pedidos.

## Como colocar no GitHub (sem terminal)

1. Baixe e extraia o arquivo ZIP no computador.
2. Entre no GitHub e crie um repositório vazio, por exemplo `boleiro-lv-mantos`.
3. Dentro do repositório, clique em **Add file → Upload files**.
4. Arraste o conteúdo da pasta `Boleiro_LV_Mantos_Site` para a área de upload. É importante que `index.html`, `assets`, `css` e `js` fiquem na raiz do repositório, não dentro de uma segunda pasta.
5. Clique em **Commit changes**.

## Publicar depois no Cloudflare Pages

1. No painel Cloudflare, abra **Workers & Pages → Create application → Pages → Connect to Git**.
2. Escolha o repositório.
3. Framework preset: **None**.
4. Build command: deixe vazio.
5. Build output directory: `/` (raiz do projeto).
6. Faça o deploy. O site não usa servidor nem banco de dados nesta primeira versão.

## Estrutura

```text
Boleiro_LV_Mantos_Site/
├── index.html
├── README.md
├── assets/
│   ├── logo-boleiro-lv-mantos.png
│   ├── logo-boleiro-lv-mantos.webp
│   ├── favicon.svg
│   └── camisas/          # 13 ilustrações provisórias em SVG
├── css/styles.css
├── js/
│   ├── app.js
│   ├── config.js         # WhatsApp e canais da loja
│   └── products.js       # preços, fotos, tamanhos e disponibilidade
└── docs/
    ├── CHECKLIST_ANTES_DE_LANCAR.md
    └── AVISO_DE_MARCAS_E_IMAGENS.md
```

## Observações importantes

- O site não processa pagamento nem guarda dados de cartão. Nesta fase, o botão de pedido prepara uma consulta por WhatsApp.
- Não há Supabase, banco de dados, login, analytics ou pixel de anúncios.
- Nenhum preço, tamanho, estoque, prazo de entrega ou condição de frete foi inventado.
- Os escudos oficiais dos clubes não foram reproduzidos. As ilustrações são genéricas e servem apenas como placeholders visuais.
- Antes de comercializar camisas com marcas, escudos e elementos protegidos, confirme com o fornecedor a procedência, a autorização de revenda e o direito de uso das fotos e marcas.
