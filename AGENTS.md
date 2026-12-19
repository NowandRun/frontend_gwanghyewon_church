# Repository Guide

## Project
- React 18 and TypeScript app bootstrapped with Create React App (`react-scripts`); TypeScript strict mode is enabled.
- Public pages and admin pages are routed through `src/routers/router.tsx` using React Router's hash router.
- Shared UI lives in `src/components`; page implementations are in `src/pages`; app state and service setup are in `src/hooks`, `src/types`, and `src/gql`.
- The app uses styled-components, Recoil, Apollo Client, and React Query. Follow the existing patterns in the touched area.

## Commands
- `npm start` runs the build, GraphQL code generation, and CRA development server concurrently.
- `npm run build` creates the production build and is the main non-interactive validation command.
- `CI=true npm test -- --watchAll=false` runs the CRA test suite once.
- `npm run generate` runs GraphQL Code Generator. It reads `GRAPHQL_SCHEMA_URL` from the environment and writes generated artifacts to `src/gql/`.

## Working Conventions
- Keep changes focused and preserve existing public APIs and local styling/state-management patterns.
- Treat `src/gql/` as generated output; update GraphQL source documents/configuration and regenerate rather than hand-editing generated files.
- Do not expose or commit secrets from `.env`; code generation may require the configured schema URL.
- There is no dedicated lint script in `package.json`; use the production build and focused tests to validate changes.