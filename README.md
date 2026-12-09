# random-proj

Roleta vertical de projetos aleatórios de software (App Mobile, SaaS, Web/Ferramenta, Game Dev, Browser Ext, CLI) com gestão de projetos simultâneos (`30 min`, `1 hora`, `3 dias`, `5 dias`), gamificação de 55 dias (8 dez → 31 jan) e gerador automático de descrições prontas para **LinkedIn** e **Instagram**.

## Stack
- **Frontend:** Next.js 15 (App Router + Tailwind CSS) — Dark Mode (Unslop)
- **Backend:** NestJS + Mongoose
- **Banco:** MongoDB 7 (com seed automática de 80 projetos inéditos)
- **Infra:** Docker Compose

## Como rodar

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- MongoDB: `mongodb://localhost:27017/random-proj`
