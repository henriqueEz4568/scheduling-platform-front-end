# Plataforma de Agendamento

Painel web para prestadores de serviço (salões, clínicas, estúdios, oficinas)
gerenciarem agenda, serviços e clientes. Front-end completo em Next.js com
camada BFF, pensado para rodar sobre uma API própria — e com um **modo demo
sem backend**, para quem quiser abrir e testar.

> **Demo:** _adicione aqui a URL do deploy_ · login aceita qualquer e-mail e senha no modo release
>
> **Screenshots:** _adicione aqui 2–3 imagens em `docs/`_

## O problema

Prestador de serviço autônomo controla agenda por WhatsApp e caderno. Os
problemas são sempre os mesmos: horário marcado em duplicidade, cliente que
não sabe quanto custa o serviço, e nenhuma visão de quanto entrou no mês.

## O que foi resolvido

| Necessidade | Como foi atendido |
| ----------- | ----------------- |
| Ver o dia sem abrir conversa | Dashboard com a agenda de hoje e os próximos agendamentos, com status de pagamento |
| Histórico consultável | Listagem paginada de agendamentos com filtro por página e totalizadores |
| Cadastro de serviços e preços | Serviços com duração e preço, usados no cálculo do horário final |
| Agendar sem errar horário | Formulário com validação de datas (zod) e escolha entre cliente existente ou novo |
| Atender público variado | Interface em pt-BR, inglês e espanhol |
| Avisar sem recarregar a tela | Notificações em tempo real via socket.io |

## Decisões técnicas

- **BFF em `src/pages/api`** em vez de chamar a API direto do navegador: o token
  de sessão fica em cookie `httpOnly`, então um XSS não o lê, e a URL do backend
  nunca é exposta no bundle.
- **`middleware.ts`** barra rota privada antes de renderizar, em vez de redirecionar
  depois que a tela já apareceu.
- **Schemas zod compartilhados** entre o formulário e o BFF: a mesma regra valida
  nos dois lados, sem duplicar.
- **Modo release com dados em memória**: a aplicação roda e é avaliável sem
  subir backend nenhum — o que torna a demo possível.
- **Paleta derivada de 4 variáveis OKLCH**: trocar a cor da marca de um cliente
  é mudar dois números, não caçar `#hex` pelo projeto.
- **CI no GitHub Actions** rodando lint, typecheck, testes e build em Node 20 e 22.

## Stack

Next.js 15 (Pages Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · react-hook-form + zod · axios · socket.io-client · vitest

## Primeiros passos

O gerenciador de pacotes é o **yarn** (v1).

```bash
cp .env.example .env.local
yarn install
yarn dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Scripts

| Script           | O que faz                          |
| ---------------- | ---------------------------------- |
| `yarn dev`       | servidor de desenvolvimento        |
| `yarn dev:release` | desenvolvimento em modo release (dados fictícios) |
| `yarn build:release` / `yarn start:release` | build/servidor de produção em modo release |
| `yarn build`     | build de produção                  |
| `yarn start`     | serve o build de produção          |
| `yarn lint`      | ESLint (`next lint`)               |
| `yarn typecheck` | `tsc --noEmit`                     |
| `yarn test`      | testes unitários (`vitest run`)    |

## Variáveis de ambiente

Veja `.env.example`.

| Variável                       | Onde é lida | Descrição |
| ------------------------------ | ----------- | --------- |
| `API_URL`                      | servidor    | URL do backend usada pelo BFF (`src/lib/server/api-client.ts`). Obrigatória em produção; em desenvolvimento cai para `http://localhost:3333/`. |
| `SIGNUP_DEFAULT_ROLE`          | servidor    | Papel das contas criadas em `/register` (padrão `admin`). O navegador não escolhe o papel. |
| `NEXT_PUBLIC_REALTIME_ENABLED` | navegador   | `true` para ligar as notificações em tempo real. |
| `NEXT_PUBLIC_REALTIME_URL`     | navegador   | URL do servidor socket.io. |
| `NEXT_PUBLIC_NODE_ENV`         | servidor e navegador | `production` chama o backend real; `release` liga o modo com dados fictícios (veja abaixo). |

> `NEXT_PUBLIC_API_URL` não é mais usada: renomeie para `API_URL`.

## Realtime (socket.io)

O sino de notificações usa socket.io através do hook `src/hooks/use-realtime.ts`.
Ele só tenta conectar quando **as duas** variáveis abaixo estão corretas; caso
contrário nenhuma conexão é aberta e o contador do sino não aparece:

- `NEXT_PUBLIC_REALTIME_ENABLED=true`
- `NEXT_PUBLIC_REALTIME_URL` com uma URL `http(s)://` ou `ws(s)://` válida

Como o cookie de sessão `token` é `httpOnly`, o JavaScript não consegue lê-lo.
O hook pede o token a `GET /api/realtime-token`, que exige uma sessão válida,
responde com `Cache-Control: no-store` e devolve 404 quando o realtime está
desligado. O socket é desconectado no logout.

> **Risco:** enquanto o realtime estiver ligado, essa rota entrega ao JavaScript
> o mesmo token que o cookie `httpOnly` protege. Um XSS na aplicação conseguiria
> lê-lo e usá-lo contra a API até ele expirar. Mantenha o realtime desligado
> onde não for usado e, idealmente, faça o backend emitir um token próprio para
> o socket, de vida curta e escopo restrito, em vez de reaproveitar o token de
> sessão.

## Modo release (dados fictícios)

Permite testar o app **sem backend**: o BFF (`src/pages/api`) responde com dados
fixos em memória e nenhuma requisição sai do servidor para o backend real.

O modo é escolhido pela variável `NEXT_PUBLIC_NODE_ENV`:

| `NEXT_PUBLIC_NODE_ENV` | Comportamento |
| ---------------------- | ------------- |
| `production` (ou vazia) | chama o backend real em `API_URL` |
| `release`              | dados fictícios (mock), sem backend |

> ⚠️ **Nunca use `NEXT_PUBLIC_NODE_ENV=release` em produção.** Nesse modo o
> login aceita **qualquer** e-mail e senha (bypass de autenticação).

Não confunda com `NODE_ENV`: esse é definido pelo próprio Next (`development`
no `yarn dev`, `production` no build/start) e não precisa estar no `.env`.

### Como ligar

**1. Pelo `.env`** (ou `.env.local`), e depois os scripts normais:

```bash
# .env
NEXT_PUBLIC_NODE_ENV=release
```

```bash
yarn dev                  # desenvolvimento
yarn build && yarn start  # produção
```

**2. Pelos scripts de release**, sem mexer no `.env`:

```bash
yarn dev:release
yarn build:release && yarn start:release
```

`API_URL` não é necessária nesse modo. Como toda `NEXT_PUBLIC_*`, o valor é
embutido no build: depois de mudar, rode o build de novo.

### O que é mockado

Tudo fica em `src/mock/`. A instância axios do BFF (`src/lib/server/api-client.ts`)
usa o `mockAdapter` quando `isMock()` é verdadeiro, então os handlers de
`pages/api` não mudam.

| Rota do backend      | Resposta |
| -------------------- | -------- |
| `POST /auth/login`   | aceita qualquer credencial; token com formato de JWT (expira em 7 dias, sem assinatura válida) |
| `POST /auth/sign_up` | adiciona o usuário |
| `GET /bookings`      | paginado por `page`/`limit` (mais recentes primeiro) |
| `POST /bookings`     | cria o agendamento (cliente existente ou novo), status `pending` |
| `GET /customers`     | 5 clientes fixos |
| `GET /services` / `POST /services` | 4 serviços fixos / adiciona serviço |

Rotas não mapeadas respondem 404 `Rota não mockada: MÉTODO /url`. O socket.io
não conecta (o sino fica sem contador) e uma faixa "Modo release: dados
fictícios" aparece no rodapé.

### Estado em memória

Os dados ficam em `globalThis.__mockDb`, compartilhados entre as rotas e
preservados no hot reload. Reiniciar o servidor volta aos valores iniciais.

## Cores (primary e secondary)

A paleta inteira sai de quatro variáveis no topo de `src/styles/globals.css`
(cores em OKLCH):

```css
:root {
  --brand-primary-hue: 275;      /* índigo */
  --brand-primary-chroma: 0.2;
  --brand-secondary-hue: 185;    /* verde-azulado */
  --brand-secondary-chroma: 0.12;
}
```

- **hue** (0–360): ≈ 25 vermelho, 70 laranja, 145 verde, 185 verde-azulado,
  250 azul, 275 índigo, 330 rosa.
- **chroma** (0–0.25): 0 é cinza, ≈ 0.2 é vivo.

Todos os tokens (fundo levemente tingido, bordas, sidebar escura, foco,
cabeçalho de tabela, gráficos e o modo escuro em `.dark`) são derivados
dessas variáveis. Use sempre as classes dos tokens (`bg-primary`,
`text-secondary-foreground`, `bg-sidebar`, `text-destructive`...) em vez de
cores fixas como `bg-blue-500` ou `#hex`.

Status de agendamento e pagamento usam o componente `StatusBadge`, que mapeia
o status para as variantes `success`, `warning`, `info`, `danger` ou `neutral`
(`src/lib/status.ts`).

## Idiomas (i18n)

A interface está em **português (pt-BR)**, **inglês (en)** e **espanhol (es)**,
usando o roteamento de i18n nativo do Next.js (Pages Router), sem bibliotecas
extras.

| Idioma | URL de exemplo       |
| ------ | -------------------- |
| pt-BR  | `/dashboard` (padrão, sem prefixo) |
| en     | `/en/dashboard`      |
| es     | `/es/dashboard`      |

- O seletor de idioma fica no header e nas telas de login e cadastro. A escolha
  fica salva no cookie `NEXT_LOCALE`.
- Na primeira visita a `/`, o Next usa o `Accept-Language` do navegador (ou o
  cookie) para abrir o idioma certo.
- As rotas `/api/*` não têm prefixo de idioma.
- Datas e valores são formatados pelo idioma; os preços continuam em reais (R$).

### Onde ficam os textos

```
src/i18n/
  config.ts            idiomas suportados e idioma padrão
  messages/pt-BR.ts    dicionário base
  messages/en.ts
  messages/es.ts
  translate.ts         translate(), formatadores (sem React; usado também no servidor)
  use-translation.ts   hook useTranslation() para os componentes
```

Para adicionar um texto, crie a chave em `pt-BR.ts` e depois em `en.ts` e
`es.ts`: o TypeScript acusa erro se faltar a chave em algum idioma, e
`src/__tests__/i18n` confere chaves e variáveis (`{name}`).

```tsx
const { t } = useTranslation();
t("dashboard.welcome", { name: "Ana" }); // "Bem-vindo de volta, Ana!"
```

As mensagens de validação dos schemas zod (`src/lib/schemas`) são chaves
(`validation.*`), traduzidas na tela com `tm()`. Mensagens que vêm do backend
são exibidas como chegam.
