# WhatsApp do fornecedor

Automação inicialmente DESATIVADA. Nenhum disparo sem configuração explícita, número autorizado e modelo aprovado pela Meta. A automação consulta novos pedidos Mercado Pago pagos e confirmados a cada cinco minutos; não importa pedidos anteriores à data de ativação. Não envia CPF, endereço, telefone ou valor pago pelo cliente. Inclui referência do pedido, produtos, quantidades, tamanhos e personalizações necessárias à confecção.

## Configuração pelo painel (sem CMD)

1. Meta for Developers: vincule o número WhatsApp Business da loja à Cloud API. Confirme se pode manter o aplicativo por coexistência, caso use o mesmo número. Obtenha consentimento do fornecedor.
2. Crie e aguarde aprovação do modelo de mensagem, na língua pt_BR, com dois parâmetros no corpo, na ordem: ID do pedido e detalhes. Exemplo: "Olá! A Boleiro LV Mantos tem um novo pedido confirmado. Pedido: {{1}}. Itens: {{2}}. Por favor, confirme a disponibilidade." A categoria depende da aprovação da Meta.
3. Cloudflare Workers & Pages > loja > Settings > Variables and Secrets: cadastre WA_ACCESS_TOKEN como segredo, WA_PHONE_NUMBER_ID, WA_SUPPLIER_NUMBER (DDI + DDD + número, somente dígitos), WA_SUPPLIER_TEMPLATE, WA_GRAPH_VERSION (versão suportada pela aplicação), WA_SUPPLIER_LANGUAGE (pt_BR), WA_SUPPLIER_START_AT (data/hora UTC ISO 8601 da ativação, por exemplo 2026-12-23T15:00:00Z; escolha a data real). Mantenha as credenciais do Supabase existentes.
4. Teste a API e o modelo em ambiente controlado antes de definir WA_SUPPLIER_ENABLED como true. Não coloque tokens no GitHub. O envio pode gerar cobranças da Meta.
5. ERP > Fornecedor: monitore os últimos 100 registros. Aceito pela Meta não confirma entrega. A fila bloqueia duplicidades por pedido. Se ocorrer timeout, erro de API ou mensagem muito longa, confira manualmente; não há retentativa automática. Desative com WA_SUPPLIER_ENABLED=false.

Limitações: um fornecedor por configuração, somente pedidos criados e pagos a partir da ativação e ainda confirmados, não arquivados. Não há confirmação de entrega/leitura nem envio de fotos. Uma mudança de pagamento concorrente à transmissão pode exigir contato manual. Não usar para enviar pedidos a destinatários não autorizados.
