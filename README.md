# Boleiro LV Mantos — catálogo do fornecedor

Site estático responsivo para apresentar referências do catálogo público da Kaka Shop / Yupoo e encaminhar consultas pelo WhatsApp.

## Catálogo incluído

O índice recebido contém **248 álbuns únicos** distribuídos em **11 clubes**. O arquivo ZIP original registra 89 álbuns com pelo menos uma imagem recuperada, totalizando 384 fotos. A página mantém o título e o link original de cada álbum e não inventa fotos, modelos, preços, estoque ou disponibilidade.

| Clube | Álbuns no índice | Álbuns com foto no ZIP |
|---|---:|---:|
| Atlético Mineiro | 19 | 4 |
| Corinthians | 35 | 13 |
| Cruzeiro | 16 | 5 |
| Flamengo | 65 | 24 |
| Fluminense | 1 | 0 |
| Grêmio | 2 | 2 |
| Internacional | 18 | 9 |
| Palmeiras | 26 | 9 |
| Santos | 26 | 6 |
| São Paulo | 16 | 8 |
| Vasco da Gama | 24 | 9 |

Bahia e Botafogo não aparecem no índice recebido. Os filtros dos 13 clubes-alvo permanecem na interface, mas clubes sem álbuns localizados ficam desabilitados até que sejam adicionadas referências reais.

## Como funciona

- Busca por clube, título e número de álbum.
- Filtros por clube e ordenação alfabética.
- Exibição paginada dos álbuns.
- Link direto para o álbum original do fornecedor.
- Lista de interesse salva no navegador e mensagem de consulta pelo WhatsApp.
- Preço, tamanhos e disponibilidade ficam como consulta; o site não processa pagamento.

## Fotos

O ZIP recebido contém 384 imagens, mas elas **ainda não foram publicadas como arquivos do site**. Para evitar imagens quebradas ou representações enganosas, os cartões atuais direcionam o visitante ao álbum original do fornecedor para ver as fotos. A cópia local das imagens precisa ser transferida e validada antes de ativar miniaturas próprias.

## Configuração antes da divulgação

1. Edite `js/config.js` e configure `whatsappNumber` (DDI + DDD + número, somente dígitos).
2. Configure Instagram e e-mail se desejar exibir esses canais.
3. Confirme com o fornecedor a existência dos produtos, valores, tamanhos, frete, prazos e entrega direta no Brasil.
4. Verifique a procedência, a autorização de revenda e os direitos de uso das imagens e marcas.
5. Defina as políticas de entrega, troca/devolução e atendimento.

## Publicação

O projeto é estático. Pode ser publicado no GitHub Pages ou Cloudflare Pages sem comando de build. O diretório de saída é a raiz do repositório.

## Estrutura principal

- `index.html`: interface da loja.
- `css/styles.css`: identidade visual e layout responsivo.
- `js/config.js`: canais de atendimento.
- `js/products.js`: catálogo direto com os 248 registros do índice; não depende de descompressão no navegador.
- `js/app.js`: busca, filtros, lista de interesse e WhatsApp.

A Boleiro LV Mantos é uma loja independente e não deve sugerir vínculo oficial com os clubes. A publicação comercial deve respeitar a legislação aplicável e os direitos de terceiros.
