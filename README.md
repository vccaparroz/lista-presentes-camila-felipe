# Lista de Presentes — Felipe & Camila

Site de lista de presentes de casamento, no estilo do convite (azul + dourado,
tema de pool party). Cada convidado pode reservar um presente, escolher em
qual loja comprar (com indicação de melhor preço) e deixar o nome — depois
disso o item fica travado para os outros convidados.

## Como funciona por baixo dos panos

- `public/` — o site em si (HTML/CSS/JS puro, sem build step).
- `public/data/gifts.json` — a lista de presentes. **É aqui que você edita
  os itens reais**, com nome, descrição, ícone/emoji e as lojas com preço e
  link.
- `netlify/functions/` — três funções serverless que guardam *quem reservou o
  quê* usando o Netlify Blobs (um banco de dados simples, incluso de graça no
  Netlify, sem precisar criar conta em nenhum outro serviço):
  - `gifts.js` — devolve a lista de reservas atuais.
  - `reserve.js` — registra uma reserva (nome do convidado + loja escolhida).
    Se o item já tiver dono, recusa com erro 409.
  - `unreserve.js` — permite desfazer uma reserva por engano, protegido por
    uma senha (variável de ambiente `ADMIN_PASSWORD`).

Sobre o "histórico de preço": não dá pra manter um comparador 100% automático
e sempre atualizado como Kabum/Zoom sem um serviço de scraping contínuo rodando
em algum servidor (o que foge do escopo de um site estático simples). O que o
site faz é mostrar, por item, os preços que você mesmo(a) coletar em cada loja,
com um selo de "melhor preço" automático no mais barato. Quando quiser
atualizar um preço, é só editar o número em `gifts.json` e publicar de novo.

## Editando a lista

Abra `public/data/gifts.json`. Cada presente é um objeto assim:

```json
{
  "id": "nome-unico-sem-espaco",
  "name": "Nome do presente",
  "icon": "🍽️",
  "category": "Cozinha",
  "description": "Uma frase descrevendo o presente.",
  "stores": [
    { "label": "Nome da loja", "url": "https://link-real-do-produto", "price": 299.90 }
  ]
}
```

- `id` precisa ser único e sem espaços (usado para controlar a reserva).
- Pode ter quantas lojas quiser em `stores` — o site destaca a mais barata
  automaticamente.
- `category` vira um filtro clicável no topo da lista.

## Publicando no Netlify (recomendado, grátis)

**Opção mais simples — Netlify + GitHub (deploy contínuo):**

1. Crie um repositório no GitHub e suba esta pasta:
   ```bash
   cd lista-presentes-felipe-camila
   git init
   git add .
   git commit -m "Lista de presentes Felipe & Camila"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/lista-presentes.git
   git push -u origin main
   ```
2. Entre em [app.netlify.com](https://app.netlify.com), clique em **Add new
   site → Import an existing project**, conecte sua conta do GitHub e escolha
   o repositório. O Netlify já detecta o `netlify.toml` (publish = `public`,
   functions = `netlify/functions`) — não precisa configurar nada manualmente.
3. Depois do primeiro deploy, vá em **Site configuration → Environment
   variables** e crie `ADMIN_PASSWORD` com uma senha só sua e da Camila — é
   ela que libera a "Área dos noivos" no rodapé do site para cancelar uma
   reserva feita por engano.
4. Em **Site configuration → Domain management**, clique em **Options → Edit
   site name** para trocar o endereço aleatório por algo como
   `felipe-e-camila.netlify.app` — essa parte é grátis e não exige domínio
   próprio.

**Alternativa sem Git — Netlify CLI (direto do seu computador):**

```bash
npm install -g netlify-cli
cd lista-presentes-felipe-camila
netlify login        # abre o navegador para você autorizar sua conta
netlify init          # cria/linka o site e já pergunta o nome dele
netlify deploy --prod
```

O `netlify init`/`deploy` cuida de publicar o site **e** as três funções
juntos. O deploy "drag and drop" do site do Netlify (arrastar a pasta no
navegador) só funciona para arquivos estáticos — ele não sobe as funções, por
isso a reserva com nome do convidado não funcionaria nessa opção.

## E se eu preferir Cloudflare?

Dá para fazer o mesmo no **Cloudflare Pages**, mas a parte de "guardar quem
reservou o quê" muda: o Cloudflare não tem um equivalente pronto ao Netlify
Blobs sem configuração extra — seria preciso criar manualmente um namespace de
Workers KV ou um banco D1 e ajustar as três funções para essa API. Como você
não tem preferência forte entre os dois, o caminho do Netlify acima é o mais
rápido de colocar no ar sem esses passos extras. Se quiser mesmo assim migrar
para Cloudflare depois, é só avisar que adapto as funções.

## Testando localmente antes de publicar

```bash
npm install -g netlify-cli
cd lista-presentes-felipe-camila
netlify dev
```

Isso sobe o site e as funções juntos em `http://localhost:8888`, com as
reservas sendo salvas localmente — ótimo para testar antes de publicar de
verdade.
