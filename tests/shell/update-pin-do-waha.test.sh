#!/usr/bin/env bash
# O update.sh sobe o pin do WAHA de quem já instalou, sem edição à mão.
#
#   bash tests/shell/update-pin-do-waha.test.sh
#
# Medido em 01/12/2026: o WhatsApp passou a recusar o login do WAHA 2026.7.2 em
# todas as instalações. O install.sh grava WAHA_IMAGE por extenso no .env, então
# trocar só o default do compose não chegava a ninguém. Prova: o pin antigo do
# kit é reescrito; imagem escolhida por quem opera fica; o default do compose e
# o do kit são o mesmo valor.
set -uo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
KIT_DIR="$RAIZ/hostgator-setup-kit"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

FAILS=0
check() {  # check <descrição> <comando...>
  if "${@:2}"; then printf '  ✓ %s\n' "$1"; else printf '  ✗ %s\n' "$1"; FAILS=$((FAILS + 1)); fi
}

rodar() {  # rodar <envfile> → o que a função ecoou, e "seguiu" se não derrubou set -e
  bash -c 'set -euo pipefail; source "$1/_common.sh"; atualizar_pin_do_waha "$2"; echo " seguiu"' _ "$KIT_DIR" "$1"
}
padrao="$(bash -c 'source "$1/_common.sh"; printf %s "$WAHA_IMAGE_PADRAO"' _ "$KIT_DIR")"

printf 'APP_URL=https://crm.exemplo\nWAHA_IMAGE="devlikeapro/waha:latest-2026.7.2"\nWAHA_DEFAULT_ENGINE=NOWEB\n' > "$WORK/antigo.env"
chmod 600 "$WORK/antigo.env"
saida="$(rodar "$WORK/antigo.env")"
check "pin antigo: ecoa o valor trocado" test "$saida" = "devlikeapro/waha:latest-2026.7.2 seguiu"
check "pin antigo: grava o padrão novo" grep -qx "WAHA_IMAGE=\"$padrao\"" "$WORK/antigo.env"
check "pin antigo: uma linha só de WAHA_IMAGE" test "$(grep -c '^WAHA_IMAGE=' "$WORK/antigo.env")" = "1"
check "pin antigo: as outras chaves ficam" grep -q '^APP_URL=https://crm.exemplo$' "$WORK/antigo.env"
check "pin antigo: o .env segue 600" test "$(stat -c %a "$WORK/antigo.env" 2>/dev/null || stat -f %Lp "$WORK/antigo.env")" = "600"

printf 'WAHA_IMAGE=devlikeapro/waha:latest-2026.7.2\n' > "$WORK/sem-aspas.env"
check "pin antigo sem aspas também é trocado" test "$(rodar "$WORK/sem-aspas.env")" = "devlikeapro/waha:latest-2026.7.2 seguiu"

printf 'WAHA_IMAGE="devlikeapro/waha-plus:latest-2026.7.2"\n' > "$WORK/plus.env"
cp "$WORK/plus.env" "$WORK/plus.antes"
check "imagem escolhida (plus): não ecoa nada" test "$(rodar "$WORK/plus.env")" = " seguiu"
check "imagem escolhida (plus): o .env fica igual" cmp -s "$WORK/plus.env" "$WORK/plus.antes"

# A versão que já está no .env de quem instalou não é trocada nem reescrita:
# subir o padrão não pode mexer no WAHA de quem já escolheu (as instalações
# deste fork já rodam a 2026.11.1 pelo .env).
for escolhida in 'devlikeapro/waha:latest-2026.11.1' '"devlikeapro/waha:latest-2026.11.1"'; do
  printf 'WAHA_IMAGE=%s\n' "$escolhida" > "$WORK/escolhida.env"
  cp "$WORK/escolhida.env" "$WORK/escolhida.antes"
  check "versão no .env ($escolhida): não ecoa nada" test "$(rodar "$WORK/escolhida.env")" = " seguiu"
  check "versão no .env ($escolhida): o .env fica igual" cmp -s "$WORK/escolhida.env" "$WORK/escolhida.antes"
done

printf 'APP_URL=https://crm.exemplo\n' > "$WORK/ausente.env"
check "sem WAHA_IMAGE: nada a fazer, o compose decide" test "$(rodar "$WORK/ausente.env")" = " seguiu"
check "sem WAHA_IMAGE: não cria a linha" test "$(grep -c '^WAHA_IMAGE=' "$WORK/ausente.env")" = "0"

check "sem .env: segue" test "$(rodar "$WORK/nao-existe.env")" = " seguiu"

check "o default do compose é o padrão do kit" \
  grep -qF "image: \${WAHA_IMAGE:-$padrao}" "$RAIZ/docker-compose.prod.yml"
check "o install.sh grava o padrão do kit" \
  grep -qF 'envq WAHA_IMAGE "${WAHA_IMAGE:-$WAHA_IMAGE_PADRAO}"' "$KIT_DIR/install.sh"
check "o update.sh chama a troca" grep -qF 'atualizar_pin_do_waha .env' "$KIT_DIR/update.sh"

[ "$FAILS" -eq 0 ] && echo "ok" || { echo "$FAILS falha(s)"; exit 1; }
