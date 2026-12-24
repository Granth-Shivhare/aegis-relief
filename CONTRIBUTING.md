# Contributing to AegisRelief

Thank you for contributing to **AegisRelief**!

## Workflow

1. Create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Keep changes focused and well-tested.
3. Never commit `.env` files, API keys, or secrets.
4. Open a Pull Request describing the problem, your changes, and how to test them.

## Code Conventions

- **Frontend (`client/`)**: React functional components, Tailwind CSS utility classes.
- **Backend (`server/`)**: Express routers under `server/src/routes/`, environment configuration via `process.env`.
