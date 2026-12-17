# Momentto Importados — catálogo digital

Catálogo estático (HTML, CSS e JavaScript, sem dependências) publicado no GitHub Pages.

**Site:** https://vittotonetto.github.io/momentto-importados/

## Estrutura

```
index.html                 página única
assets/css/styles.css      estilos (paleta oficial Momentto sobre fundo #F7FBFF)
assets/js/config.js        configuração comercial (WhatsApp)
assets/js/app.js           busca, filtros, cards e "Minha consulta"
assets/brand/              símbolo e logo oficiais da Momentto (sem alterações)
assets/fonts/              DM Sans + licença SIL OFL
assets/img/produtos/       ilustrações provisórias por categoria
data/produtos.json         produtos e categorias
```

## Como atualizar

- **Produtos:** editar `data/produtos.json`. Campos: `id`, `nome`, `marca`, `categoria`, `detalhe`, `volume` (opcional), `imagem` (opcional) e `nomeHistorico` (nome usado na planilha original).
- **Fotos reais:** salvar em `assets/img/produtos/` (ex.: `jameson-triple.webp`, fundo neutro, 800×1000) e preencher `"imagem": "assets/img/produtos/jameson-triple.webp"`. O selo "Imagem provisória" some sozinho.
- **WhatsApp:** preencher `whatsapp` em `assets/js/config.js` com código do país + DDD + número (só dígitos). Enquanto estiver vazio, o botão fica desativado e o visitante pode copiar a mensagem.

## Fotos dos produtos

As fotos são imagens de referência dos produtos (fabricantes), coletadas no site da Barão Free Shop (perfumes, beleza e chocolates), em anúncios do Mercado Livre, no site oficial fernetstock.cz (Fernet Stock) e na Bebida Online (Fernet Stock Citrus). O tratamento foi só recorte das margens, padronização do enquadramento em 600×800, leve nitidez e contraste. Rótulo, cor e embalagem não foram alterados. Os direitos sobre marcas e imagens pertencem aos respectivos fabricantes.

## Seleção de produtos

Além do histórico de bebidas, o catálogo inclui itens leves e compactos entre os mais anunciados pelos free shops de Rivera (Barão Free Shop, Shopping China e Brasil Free Shop): perfumes, beleza, eletrônicos pequenos e chocolates. O campo `referenciaLoja` guarda o nome do item como aparece na loja.

## Atualizações

Ao alterar CSS ou JavaScript, troque o `?v=` nos links do `index.html` (ex.: `?v=20261217c` → `?v=20261218a`) para os visitantes receberem a versão nova sem esperar o cache.

## Regras de publicação

- Sem preços públicos: disponibilidade e valores são confirmados no atendimento.
- Não publicar custos, câmbio, comissões ou nomes de clientes da planilha de controle.
- Aviso legal de bebidas alcoólicas no rodapé.

## Testar localmente

```
python -m http.server 8000
```
Abrir http://localhost:8000 (o catálogo usa `fetch`, então não funciona abrindo o arquivo direto).
