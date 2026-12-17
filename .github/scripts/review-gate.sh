#!/usr/bin/env bash
# Проверка свежего одобрения Ревьюера (0n26-v2-reviewer[bot]) для PR.
#
# Условие успеха: последний отзыв этого ревьюера в состоянии APPROVED и
# оставлен на текущем коммите PR (review.commit_id == pull_request.head.sha).
# Дата коммита не используется: новый пуш меняет head.sha, и одобрение на
# старом коммите сразу считается устаревшим, даже если дата коммита в прошлом.
#
# Скрипт запускается доверенным workflow из main (событие workflow_run) и не
# исполняет код из PR. Результат публикуется через Checks API чеком
# `review-gate` на head SHA PR (при CREATE_CHECK=1).
#
# Входные переменные окружения:
#   GH_TOKEN     — github.token с правами pull-requests: read и checks: write
#   REPO         — owner/name репозитория
#   PR_NUMBER    — номер PR (может быть пустым: тогда ищем открытый PR по HEAD_SHA)
#   HEAD_SHA     — head SHA из workflow_run (для поиска PR, если PR_NUMBER пуст)
#   REVIEWER     — логин ревьюера (по умолчанию 0n26-v2-reviewer[bot])
#   CREATE_CHECK — 1: создать check-run review-gate на head SHA PR
set -euo pipefail

REPO="${REPO:?REPO is required}"
REVIEWER="${REVIEWER:-0n26-v2-reviewer[bot]}"
PR_NUMBER="${PR_NUMBER:-}"
HEAD_SHA="${HEAD_SHA:-}"
CREATE_CHECK="${CREATE_CHECK:-0}"
CHECK_NAME="${CHECK_NAME:-review-gate}"
check_sha="${HEAD_SHA}"

# Публикует результат на head PR (если включено) и завершает скрипт.
finish() {
  local conclusion="$1" message="$2" title
  if [[ "$CREATE_CHECK" == "1" && -n "$check_sha" && "$check_sha" != "null" ]]; then
    if [[ "$conclusion" == "success" ]]; then
      title="Одобрение Ревьюера свежее"
    else
      title="Нужно свежее одобрение Ревьюера"
    fi
    if ! gh api "repos/${REPO}/check-runs" \
      -f name="$CHECK_NAME" \
      -f head_sha="$check_sha" \
      -f status=completed \
      -f conclusion="$conclusion" \
      -f "output[title]=$title" \
      -f "output[summary]=$message" \
      --jq '.id' >/dev/null; then
      echo "::error::Не удалось создать check-run ${CHECK_NAME} на ${check_sha}."
      exit 1
    fi
  fi
  if [[ "$conclusion" == "success" ]]; then
    echo "$message"
    exit 0
  fi
  echo "::error::$message"
  exit 1
}

# Ищем открытый PR по SHA, если номер не передан (например, PR из форка).
# workflow_run.head_sha для pull_request/pull_request_review может быть SHA
# merge-коммита refs/pull/N/merge, поэтому сверяем и head.sha, и merge_commit_sha.
if [[ -z "$PR_NUMBER" || "$PR_NUMBER" == "null" ]]; then
  if [[ -z "$HEAD_SHA" || "$HEAD_SHA" == "null" ]]; then
    echo "::error::Не переданы PR_NUMBER и HEAD_SHA — не удалось определить PR."
    exit 1
  fi
  pulls_json="$(gh api "repos/${REPO}/commits/${HEAD_SHA}/pulls")"
  PR_NUMBER="$(jq -r --arg sha "$HEAD_SHA" '
    [.[] | select(.state == "open" and (.head.sha == $sha or .merge_commit_sha == $sha))]
    | first | .number // empty
  ' <<<"$pulls_json")"
  if [[ -z "$PR_NUMBER" ]]; then
    echo "::error::Не найден открытый PR для коммита ${HEAD_SHA}."
    exit 1
  fi
fi

pr_json="$(gh api "repos/${REPO}/pulls/${PR_NUMBER}")"

head_sha="$(jq -r '.head.sha' <<<"$pr_json")"
if [[ -z "$head_sha" || "$head_sha" == "null" ]]; then
  finish failure "Не удалось определить текущий коммит (head SHA) PR #${PR_NUMBER}."
fi
check_sha="$head_sha"

is_draft="$(jq -r '.draft' <<<"$pr_json")"
if [[ "$is_draft" == "true" ]]; then
  finish failure "PR ещё черновик — одобрение не проверяется до готовности к ревью."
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
  finish failure "Нет одобрения от ${REVIEWER}. Нужно свежее одобрение на текущем коммите PR (${head_sha})."
fi

state="$(jq -r '.state' <<<"$last_review")"
submitted_at="$(jq -r '.submitted_at' <<<"$last_review")"
review_commit="$(jq -r '.commit_id' <<<"$last_review")"

case "$state" in
  APPROVED)
    if [[ "$review_commit" == "$head_sha" ]]; then
      finish success "Одобрение ${REVIEWER} свежее: отзыв ${submitted_at} оставлен на текущем коммите ${head_sha}."
    fi
    finish failure "Одобрение ${REVIEWER} устарело: оно оставлено на коммите ${review_commit}, а текущий коммит PR — ${head_sha}. После нового пуша нужно свежее одобрение на текущем коммите."
    ;;
  CHANGES_REQUESTED)
    finish failure "${REVIEWER} запросил изменения (${submitted_at}). Нужно исправить замечания и получить свежее одобрение на текущем коммите PR (${head_sha})."
    ;;
  DISMISSED)
    finish failure "Одобрение ${REVIEWER} отклонено (dismissed, ${submitted_at}). Нужно свежее одобрение на текущем коммите PR (${head_sha})."
    ;;
  *)
    finish failure "Последний отзыв ${REVIEWER} — ${state} (${submitted_at}), это не одобрение. Нужно свежее одобрение APPROVED на текущем коммите PR (${head_sha})."
    ;;
esac
