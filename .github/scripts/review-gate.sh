#!/usr/bin/env bash
# Проверка свежего одобрения Ревьюера (0n26-v2-reviewer[bot]) для PR.
#
# Условие успеха: последний отзыв этого ревьюера в состоянии APPROVED и
# оставлен на текущем коммите PR (review.commit_id == pull_request.head.sha).
# Дата коммита не используется: новый пуш меняет head.sha, и одобрение на
# старом коммите сразу считается устаревшим, даже если дата коммита в прошлом.
#
# Скрипт запускается доверенным workflow из main (событие pull_request_review)
# и не исполняет код из PR.
#
# Входные переменные окружения:
#   GH_TOKEN  — токен с правом pull-requests: read (в CI это github.token)
#   REPO      — owner/name репозитория
#   PR_NUMBER — номер PR
#   REVIEWER  — логин ревьюера (по умолчанию 0n26-v2-reviewer[bot])
set -euo pipefail

REPO="${REPO:?REPO is required}"
PR_NUMBER="${PR_NUMBER:?PR_NUMBER is required}"
REVIEWER="${REVIEWER:-0n26-v2-reviewer[bot]}"

fail() {
  echo "::error::$1"
  exit 1
}

pr_json="$(gh api "repos/${REPO}/pulls/${PR_NUMBER}")"

is_draft="$(jq -r '.draft' <<<"$pr_json")"
if [[ "$is_draft" == "true" ]]; then
  fail "PR ещё черновик — одобрение не проверяется до готовности к ревью."
fi

head_sha="$(jq -r '.head.sha' <<<"$pr_json")"
if [[ -z "$head_sha" || "$head_sha" == "null" ]]; then
  fail "Не удалось определить текущий коммит (head SHA) PR."
fi

# Все отзывы PR (со всех страниц), только от нужного ревьюера и не черновики отзывов.
reviews_json="$(gh api --paginate --slurp "repos/${REPO}/pulls/${PR_NUMBER}/reviews?per_page=100")"
last_review="$(jq -c --arg reviewer "$REVIEWER" '
  add
  | map(select(.user.login == $reviewer and .state != "PENDING"))
  | sort_by(.submitted_at)
  | if length == 0 then null else last end
' <<<"$reviews_json")"

if [[ "$last_review" == "null" || -z "$last_review" ]]; then
  fail "Нет одобрения от ${REVIEWER}. Нужно свежее одобрение на текущем коммите PR (${head_sha})."
fi

state="$(jq -r '.state' <<<"$last_review")"
submitted_at="$(jq -r '.submitted_at' <<<"$last_review")"
review_commit="$(jq -r '.commit_id' <<<"$last_review")"

case "$state" in
  APPROVED)
    if [[ "$review_commit" == "$head_sha" ]]; then
      echo "Одобрение ${REVIEWER} свежее: отзыв ${submitted_at} оставлен на текущем коммите ${head_sha}."
      exit 0
    fi
    fail "Одобрение ${REVIEWER} устарело: оно оставлено на коммите ${review_commit}, а текущий коммит PR — ${head_sha}. После нового пуша нужно свежее одобрение на текущем коммите."
    ;;
  CHANGES_REQUESTED)
    fail "${REVIEWER} запросил изменения (${submitted_at}). Нужно исправить замечания и получить свежее одобрение на текущем коммите PR (${head_sha})."
    ;;
  DISMISSED)
    fail "Одобрение ${REVIEWER} отклонено (dismissed, ${submitted_at}). Нужно свежее одобрение на текущем коммите PR (${head_sha})."
    ;;
  *)
    fail "Последний отзыв ${REVIEWER} — ${state} (${submitted_at}), это не одобрение. Нужно свежее одобрение APPROVED на текущем коммите PR (${head_sha})."
    ;;
esac
