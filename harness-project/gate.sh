#!/bin/sh
# Gate de Cartela: lo ejecutan el implementer antes de declarar passing, el validator antes de aceptar
# y el host antes de hacer el commit. Es lo que pide CLAUDE.md: lint, typecheck y tests.
# Los e2e (pnpm test:e2e) quedan fuera: necesitan la web y la API arrancadas.
set -eu
cd "$(dirname "$0")/.."

want="$(tr -d 'v \n' < .nvmrc 2>/dev/null || echo 24)"
have="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$have" -lt "${want%%.*}" ]; then
  echo "El gate necesita Node ${want} (tienes $(node -v)). Ejecuta: nvm use ${want}" >&2
  exit 1
fi

# Un worktree de feature nuevo no trae node_modules.
if [ ! -d node_modules ]; then
  echo "▸ pnpm install (primera vez en este checkout)"
  pnpm install --frozen-lockfile --prefer-offline
fi

echo "▸ pnpm lint"
pnpm lint
echo "▸ pnpm typecheck"
pnpm typecheck
echo "▸ pnpm test"
pnpm test
echo "✓ gate en verde"
