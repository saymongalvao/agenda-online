# Agenda Online

Sistema de agendamento online para profissionais autônomos (estúdios de beleza, por exemplo): a cliente escolhe os serviços, o dia e o horário pelo celular, sem criar conta, e a profissional gerencia tudo em um painel.

Desenvolvido originalmente como projeto freelance; esta é a versão genérica, sem nenhum dado do cliente.

<img src="docs/cliente-servicos.png" alt="Tela de escolha de serviços" width="360">

## Funcionalidades

**Para a cliente**
- Fluxo em 3 passos (serviços → dia e horário → dados), pensado para celular.
- Só mostra horários realmente livres, considerando duração dos serviços, intervalo de almoço, folga entre atendimentos e feriados nacionais.
- Confirmação com mensagem pronta para o WhatsApp e arquivo `.ics` para a agenda do celular.
- Cancelamento pelo próprio link, dentro do prazo definido pela profissional.

**Para a profissional** (`/admin`)
- Agenda do dia, encaixes, bloqueios de horário e cancelamentos.
- Horários de funcionamento por dia da semana, almoço e antecedência máxima.
- Cadastro de serviços com preço, duração e ordem.
- Dados do estúdio e cor de destaque.

## Segurança

Não há servidor próprio: o site é estático e os dados ficam no Firestore, protegidos por **regras de segurança** (`firestore.rules`):

- Só a conta dona do painel lê os dados das clientes.
- A cliente agenda sem login, mas o horário aparece ocupado para as outras **sem expor dados pessoais**.
- Duas pessoas não conseguem reservar o mesmo horário, nem ao mesmo tempo (transação).
- O cancelamento pelo link usa um token cujo hash fica salvo; sem o link certo, não cancela.

Essas regras têm **testes automatizados** contra os emuladores do Firebase (`tests/firestore.test.ts`), incluindo tentativas de burlar o app gravando direto no banco.

## Tecnologias

Next.js (exportação estática) · React · TypeScript · Tailwind CSS · Radix UI · Firebase (Auth, Firestore, Hosting) · Node test runner

## Como rodar localmente

Requer Node.js 20+ e Java 11+ (para os emuladores do Firebase). Tudo roda localmente, sem conta no Firebase.

```bash
npm install
npm run dev:full     # emuladores + site em http://localhost:3000
npm run seed:demo    # em outro terminal: cria um estúdio fictício com agendamentos
```

Painel: `http://localhost:3000/admin` com `demo@exemplo.com` / `demo1234` (conta que só existe no emulador).

Testes das regras de segurança:

```bash
npm test
```

## Publicar

1. Crie um projeto no Firebase com Authentication (e-mail/senha) e Firestore.
2. Copie `.env.example` para `.env.production.local` e preencha com a configuração web do projeto.
3. Coloque o ID do projeto em `.firebaserc`.
4. `npm run deploy` (gera o site estático e publica Hosting + regras).
5. Acesse `/admin/setup` com a conta da profissional para criar o painel.

## Estrutura

```
src/
  app/                 páginas (cliente, /admin, /cancelar, /privacidade)
  components/
    client/            fluxo de agendamento
    pro/               painel da profissional
    admin/             login e configuração inicial
    ui/                componentes base (padrão shadcn/ui)
  lib/
    availability.ts    cálculo de horários livres
    db.ts              acesso ao Firestore e transações
    holidays.ts        feriados nacionais
firestore.rules        regras de segurança
tests/                 testes das regras com os emuladores
scripts/seed-demo.ts   dados fictícios para demonstração
```
