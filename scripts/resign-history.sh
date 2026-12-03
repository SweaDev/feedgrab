#!/usr/bin/env bash
# Re-signs every commit that isn't signed by your key, keeping trees, messages, authors, committers
# and their dates (GIT_AUTHOR_DATE, GIT_COMMITTER_DATE) exactly. Then moves `main` to the rewritten
# branch tip, moves every tag to its rewritten commit (annotated tags keep their message, tagger and
# date, and are signed), and creates the pending tags from the branch's scripts/release-tags.txt.
# The same file lives in feedgrab and Ghostify (scripts/resign-history.sh); keep the copies identical.
#
# Usage: scripts/resign-history.sh [options]
#   --report          list each commit's local signature status (and GitHub's, with gh), change nothing
#   --push            rewrite, verify, then push main, the branch and the tags (asks first)
#   --branch NAME     branch to rewrite and fast-forward main to; default: the checked-out branch,
#                     or, on main or a detached HEAD, the only remote branch ahead of main (none: main)
#   --main NAME       main branch (default: main)
#   --remote NAME     remote (default: origin)
#   --fix-identity E  author/committer email to replace with your user.name/user.email (dates
#                     kept); repeatable, default noreply@anthropic.com (an agent's identity)
#   --small-batch M   when 1-3 tags besides the newest pending one would be batched (GitHub would
#                     run a workflow for each): last = push only the newest pending tag (default),
#                     manual = push no tags; either way the commands for the rest are printed
#   --yes             don't ask before pushing (the small-batch choice takes its default)
#   -h, --help        show this help
# Local main and the branch are moved to the result: they may lag the remote branch (a local main
# fast-forwarded to it is fine) but must not hold unpushed work.
# Without --report or --push it is a dry run: it rewrites into new objects, verifies them and prints
# the push plan; no ref changes, except taking tags from the remote (see the last paragraph).
#
# Only the newest pending tag runs a release workflow: GitHub creates no push events when more than
# three tags are pushed at once, so every other moved or created tag goes in one batch, and the
# newest pending tag is pushed alone afterwards. A batch of 1-3 tags isn't pushed (see --small-batch).
#
# A tag that differs from the remote's keeps the copy that points into the branch's history: yours
# (it is pushed) or the remote's (it replaces yours, kept under refs/resign-backup/). When both do,
# it stops and prints the command for each choice.
set -euo pipefail
# Any failure that set -e turns into an exit says where; die() explains the expected ones itself.
set -E
trap 'rc=$?; if [ "$BASH_SUBSHELL" = 0 ]; then printf "\033[31merror:\033[0m line %s: %s (exit %s)\n" "$LINENO" "$BASH_COMMAND" "$rc" >&2; fi' ERR
if [ "${BASH_VERSINFO[0]}" -lt 4 ] || { [ "${BASH_VERSINFO[0]}" -eq 4 ] && [ "${BASH_VERSINFO[1]}" -lt 4 ]; }; then
  echo "bash 4.4+ is needed (macOS: brew install bash, then run it with that bash)" >&2
  exit 1
fi

BRANCH='' MAIN=main REMOTE=origin MODE=dry YES=0 SMALL_BATCH=''
FIX_IDS=(noreply@anthropic.com)
while [ $# -gt 0 ]; do
  case "$1" in
    --report) MODE=report; shift ;;
    --push) MODE=push; shift ;;
    --branch) BRANCH="$2"; shift 2 ;;
    --main) MAIN="$2"; shift 2 ;;
    --remote) REMOTE="$2"; shift 2 ;;
    --fix-identity) FIX_IDS+=("$2"); shift 2 ;;
    --small-batch) SMALL_BATCH="$2"; shift 2 ;;
    --yes) YES=1; shift ;;
    -h|--help) sed -n '2,29p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

say() { printf '\033[1m==>\033[0m %s\n' "$*"; }
ok() { printf '    %s\n' "$*"; }
die() { printf '\033[31merror:\033[0m %s\n' "$*" >&2; exit 1; }

cd "$(git rev-parse --show-toplevel)"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# ---- preflight ---------------------------------------------------------------------------------
say "Preflight"
ver=$(git version | awk '{print $3}')
[ "$(printf '%s\n2.34.0\n' "$ver" | sort -V | head -1)" = 2.34.0 ] || die "git $ver is too old (need 2.34+)"
if ! git diff --quiet || ! git diff --cached --quiet; then die "commit or stash your changes first"; fi
FORMAT=$(git config gpg.format || echo openpgp)
SIGNKEY=$(git config user.signingkey || true)
# Signature checks run through `sig`: quiet, and able to read SSH signatures (as "not yours")
# even when you sign with OpenPGP and have no allowed-signers file.
SIGOPTS=()
signers=$(git config gpg.ssh.allowedSignersFile || true)
signers="${signers/#\~/$HOME}"
if [ -z "$signers" ] || [ ! -f "$signers" ]; then
  : > "$TMP/no-signers"
  SIGOPTS=(-c "gpg.ssh.allowedSignersFile=$TMP/no-signers")
fi
sig() { git "${SIGOPTS[@]}" "$@" 2>/dev/null; }
MYFPRS=""
case "$FORMAT" in
  ssh)
    [ -n "$SIGNKEY" ] || die "no user.signingkey; run scripts/setup-env.sh first"
    pub="$SIGNKEY"
    case "$pub" in
      key::*) printf '%s\n' "${pub#key::}" > "$TMP/key.pub"; pub="$TMP/key.pub" ;;
      ssh-*) printf '%s\n' "$pub" > "$TMP/key.pub"; pub="$TMP/key.pub" ;;
    esac
    pub="${pub/#\~/$HOME}"
    [ -f "$pub" ] || die "signing key $pub not found"
    MYKEY=$(ssh-keygen -lf "$pub" | awk '{print $2}')
    body=$(awk '{print $2}' "$pub")
    if [ ${#SIGOPTS[@]} -gt 0 ] || ! grep -qF "$body" "$signers" 2>/dev/null; then
      die "your key is not in gpg.ssh.allowedSignersFile, so git can't check signatures; run scripts/setup-env.sh"
    fi
    ;;
  openpgp)
    GPG=$(git config gpg.openpgp.program || git config gpg.program || echo gpg)
    spec=${SIGNKEY:-$(git config user.email)}
    MYFPRS=$("$GPG" --batch --with-colons --list-secret-keys "${spec%!}" 2>/dev/null |
      awk -F: '$1 == "fpr" { print $10 }')
    [ -n "$MYFPRS" ] || die "no secret GPG key for '$spec' (set user.signingkey to your key id)"
    MYKEY=$(head -1 <<<"$MYFPRS")
    ;;
  *) die "gpg.format $FORMAT isn't supported (use openpgp or ssh)" ;;
esac
ok "signing with $FORMAT key $MYKEY ($(git config user.name) <$(git config user.email)>)"
if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
  say "Unshallowing (the whole history is rewritten)"
  git fetch --unshallow "$REMOTE"
fi
git fetch --quiet --prune --no-tags "$REMOTE" "+refs/heads/*:refs/remotes/$REMOTE/*"
git rev-parse -q --verify "refs/remotes/$REMOTE/$MAIN" >/dev/null || die "$REMOTE has no $MAIN"
OLD_MAIN=$(git rev-parse "refs/remotes/$REMOTE/$MAIN")

# The branch to rewrite: --branch, else the checked-out branch, else the one remote branch ahead of
# main (so a session's branch is found without naming it), else main itself.
CURRENT=$(git symbolic-ref -q --short HEAD || true)
if [ -n "$BRANCH" ]; then
  how="--branch"
elif [ -n "$CURRENT" ] && [ "$CURRENT" != "$MAIN" ]; then
  BRANCH=$CURRENT how="checked out"
else
  ahead=()
  while read -r b; do
    if [ "$b" = "$MAIN" ] || [ "$b" = HEAD ]; then continue; fi
    t=$(git rev-parse "refs/remotes/$REMOTE/$b")
    if [ "$t" != "$OLD_MAIN" ] && git merge-base --is-ancestor "$OLD_MAIN" "$t"; then ahead+=("$b"); fi
  done < <(git for-each-ref --sort=-committerdate --format='%(refname:lstrip=3)' "refs/remotes/$REMOTE/")
  # A local main that is ahead of the remote one (e.g. fast-forwarded to a session branch) narrows it.
  narrowed=''
  lmain=$(git rev-parse -q --verify "refs/heads/$MAIN" || true)
  if [ ${#ahead[@]} -gt 1 ] && [ -n "$lmain" ] && ! git merge-base --is-ancestor "$lmain" "$OLD_MAIN"; then
    holding=()
    for b in "${ahead[@]}"; do
      if git merge-base --is-ancestor "$lmain" "refs/remotes/$REMOTE/$b"; then holding+=("$b"); fi
    done
    if [ ${#holding[@]} -gt 0 ]; then ahead=("${holding[@]}") narrowed=" that holds local $MAIN"; fi
  fi
  case ${#ahead[@]} in
    0) BRANCH=$MAIN how="no $REMOTE branch is ahead of $MAIN" ;;
    1) BRANCH=${ahead[0]} how="the only $REMOTE branch ahead of $MAIN$narrowed" ;;
    *) die "several $REMOTE branches are ahead of $MAIN (newest first: ${ahead[*]}); pick one with --branch" ;;
  esac
fi
git rev-parse -q --verify "refs/remotes/$REMOTE/$BRANCH" >/dev/null ||
  die "$BRANCH is not on $REMOTE; push it first (or pick another with --branch)"
OLD_TIP=$(git rev-parse "refs/remotes/$REMOTE/$BRANCH")
git merge-base --is-ancestor "$OLD_MAIN" "$OLD_TIP" ||
  die "$REMOTE/$MAIN is not an ancestor of $REMOTE/$BRANCH; merge them first"
# Whether every commit of $1 missing from $2 has a copy on $2 (same tree, author date and message),
# as when $1 is a local branch left from before an earlier re-signing.
copies() {
  local missing
  missing=$(comm -23 <(git log --format='%T %at %s' "$2..$1" | sort) \
    <(git log --format='%T %at %s' "$1..$2" | sort))
  [ -z "$missing" ]
}
# Local main and the branch are moved to the result, so everything on them must be on the remote
# branch: they may lag it (local main fast-forwarded to the branch is fine) or predate an earlier
# re-signing, but must not hold unpushed work.
for b in "$MAIN" "$BRANCH"; do
  l=$(git rev-parse -q --verify "refs/heads/$b") || continue
  git merge-base --is-ancestor "$l" "$OLD_TIP" && continue
  copies "$l" "$OLD_TIP" ||
    die "local $b has commits that $REMOTE/$BRANCH lacks; push them to $BRANCH, or reset it to $REMOTE/$b, first"
  ok "local $b predates an earlier re-signing (its commits are on $REMOTE/$BRANCH re-signed); it will be moved"
done
SAME=0
[ "$BRANCH" = "$MAIN" ] && SAME=1
ok "$MAIN $(git rev-parse --short "$OLD_MAIN"), $BRANCH $(git rev-parse --short "$OLD_TIP") ($how)"

# ---- remote tags -------------------------------------------------------------------------------
# Not `git fetch --tags`: it refuses (quietly, with --quiet) to replace a tag that differs locally.
say "Tags on $REMOTE"
declare -A RTAG RPEEL PUSH_TAG
while read -r oid ref; do
  t=${ref#refs/tags/}
  case "$t" in *'^{}') RPEEL[${t%'^{}'}]=$oid ;; *) RTAG[$t]=$oid ;; esac
done < <(git ls-remote --tags "$REMOTE")
REMOTE_TAGS=$(printf '%s\n' "${!RTAG[@]}" | sort -V)
on_branch() { git merge-base --is-ancestor "$1" "$OLD_TIP" 2>/dev/null; }
desc() { git log -1 --format='%h %s' "$1" 2>/dev/null || printf '%.7s' "$1"; }
missing=() same=0
for t in $REMOTE_TAGS; do
  r=${RTAG[$t]} rc=${RPEEL[$t]:-${RTAG[$t]}}
  l=$(git rev-parse -q --verify "refs/tags/$t" || true)
  if [ -z "$l" ]; then missing+=("$t"); continue; fi
  if [ "$l" = "$r" ]; then same=$((same + 1)); continue; fi
  lc=$(git rev-parse -q --verify "refs/tags/$t^{commit}" || true)
  r_on=0 l_on=0
  if on_branch "$rc"; then r_on=1; fi
  if [ -n "$lc" ] && on_branch "$lc"; then l_on=1; fi
  case "$r_on$l_on" in
    10)
      if [ "$MODE" = report ]; then
        ok "$t: $REMOTE's ($(desc "$rc")) would replace yours ($(desc "$lc")), which predates a re-signing"
      else
        git update-ref "refs/resign-backup/replaced/tags/$t" "$l"
        git fetch --quiet --no-tags --force "$REMOTE" "refs/tags/$t:refs/tags/$t"
        ok "$t: took $REMOTE's ($(desc "$rc")); yours predated a re-signing (kept as refs/resign-backup/replaced/tags/$t)"
      fi
      ;;
    01)
      PUSH_TAG[$t]=1
      ok "$t: yours ($(desc "$lc")) goes in the push plan; $REMOTE's ($(desc "$rc")) predates a re-signing"
      ;;
    11)
      msg="$t differs from $REMOTE's and both are on $BRANCH: yours $(desc "$lc"), $REMOTE's $(desc "$rc")."
      msg+=" Keep yours: git push --force $REMOTE refs/tags/$t:refs/tags/$t"
      msg+=" | or take $REMOTE's: git fetch --force $REMOTE refs/tags/$t:refs/tags/$t"
      if [ "$MODE" = report ]; then ok "warning: $msg"; else die "$msg"; fi
      ;;
    *) ok "$t: yours and $REMOTE's differ, and neither is on $BRANCH; left as they are" ;;
  esac
done
if [ ${#missing[@]} -gt 0 ]; then
  if [ "$MODE" = report ]; then
    ok "${#missing[@]} tag(s) only on $REMOTE (fetched by the dry run and --push): ${missing[*]}"
  else
    refs=()
    for t in "${missing[@]}"; do refs+=("refs/tags/$t:refs/tags/$t"); done
    git fetch --quiet --no-tags "$REMOTE" "${refs[@]}"
    ok "fetched ${#missing[@]} tag(s) only on $REMOTE: ${missing[*]}"
  fi
fi
ok "$same tag(s) match $REMOTE"

mine() { [ -n "$1" ] && grep -qxF "$1" <<<"$MYFPRS"; }

# Whether a commit or tag is already signed by your key (OpenPGP: good, trusted or not).
good() { # good <commit-or-tag> <commit|tag>
  local st key fpr pfpr raw
  if [ "$FORMAT" = ssh ]; then
    if [ "$2" = commit ]; then
      IFS='|' read -r st key < <(sig log -1 --format='%G?|%GK' "$1") || return 1
    else
      sig verify-tag "$1" >/dev/null || return 1
      key=$(git "${SIGOPTS[@]}" verify-tag --raw "$1" 2>&1 | grep -oE 'SHA256:[A-Za-z0-9+/=]+' | head -1)
      st=G
    fi
    [ "$st" = G ] && [ "$key" = "$MYKEY" ]
    return
  fi
  if [ "$2" = commit ]; then
    IFS='|' read -r st fpr pfpr < <(sig log -1 --format='%G?|%GF|%GP' "$1") || return 1
    case "$st" in G | U) ;; *) return 1 ;; esac
  else
    raw=$(git "${SIGOPTS[@]}" verify-tag --raw "$1" 2>&1 || true)
    grep -q '^\[GNUPG:\] GOODSIG ' <<<"$raw" || return 1
    read -r fpr pfpr < <(awk '$2 == "VALIDSIG" { print $3, $NF }' <<<"$raw")
  fi
  mine "$fpr" || mine "$pfpr"
}

ME_NAME=$(git config user.name || true)
ME_EMAIL=$(git config user.email || true)
if [ -z "$ME_NAME" ] || [ -z "$ME_EMAIL" ]; then die "set git user.name and user.email first"; fi
for e in "${FIX_IDS[@]}"; do
  [ "$e" != "$ME_EMAIL" ] || die "your own user.email ($e) is in --fix-identity; set your identity first"
done
fixid() { local e; for e in "${FIX_IDS[@]}"; do [ "$1" = "$e" ] && return 0; done; return 1; }
# Whether a commit's author or committer is an identity to replace.
wrong_ident() {
  local ae ce
  IFS='|' read -r ae ce < <(git log -1 --format='%ae|%ce' "$1")
  fixid "$ae" || fixid "$ce"
}

if [ "$MODE" = report ]; then
  say "Commits on $BRANCH (oldest first): local status, GitHub verified"
  slug=$(git remote get-url "$REMOTE" | sed -E 's#(git@github.com:|https://github.com/)##; s#\.git$##')
  use_gh=0
  command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1 && use_gh=1
  bad=0 wrong=0
  while read -r c; do
    st=$(sig log -1 --format='%G?' "$c")
    on=$(git merge-base --is-ancestor "$c" "$OLD_MAIN" && echo "$MAIN" || echo "$BRANCH")
    gh_v=-
    [ "$use_gh" = 1 ] && gh_v=$(gh api "repos/$slug/commits/$c" --jq .commit.verification.verified 2>/dev/null || echo '?')
    if good "$c" commit; then st="$st*"; else bad=$((bad + 1)); fi
    if wrong_ident "$c"; then st="$st!"; wrong=$((wrong + 1)); fi
    printf '    %s %-2s %-6s gh:%-5s %s\n' "$(git rev-parse --short "$c")" "$st" "$on" "$gh_v" "$(git log -1 --format=%s "$c" | cut -c1-70)"
  done < <(git rev-list --reverse --topo-order "$OLD_TIP")
  ok "$bad commit(s) not signed by your key would be re-signed"
  ok "$wrong commit(s) by ${FIX_IDS[*]} (!) would get your identity ($ME_NAME <$ME_EMAIL>), dates kept"
  others=$(git log --format='%an <%ae>%n%cn <%ce>' "$OLD_TIP" | sort -u |
    grep -vxF "$ME_NAME <$ME_EMAIL>" | grep -vF "${FIX_IDS[@]/#/-e}" || true)
  [ -z "$others" ] || ok "other identities, kept as they are: $(tr '\n' ';' <<<"$others" | sed 's/;$//; s/;/; /g')"
  ok "status: * = signed by your key; G good, U good but key not trusted, N none, E can't check (not your key), B/X/Y/R bad or expired"
  [ "$use_gh" = 1 ] || ok "install and log in to gh to also see GitHub's verdict"
  exit 0
fi

# ---- rewrite commits ---------------------------------------------------------------------------
say "Rewriting commits"
declare -A MAP
kept=0 signed=0
while read -r c; do
  parents=()
  changed=0
  for p in $(git log -1 --format=%P "$c"); do
    np=${MAP[$p]:-$p}
    [ "$np" = "$p" ] || changed=1
    parents+=(-p "$np")
  done
  if [ "$changed" = 0 ] && ! wrong_ident "$c" && good "$c" commit; then
    MAP[$c]=$c
    kept=$((kept + 1))
    continue
  fi
  git cat-file commit "$c" | sed '1,/^$/d' > "$TMP/msg"
  mapfile -d '' f < <(git log -1 --format='%an%x00%ae%x00%ad%x00%cn%x00%ce%x00%cd%x00' --date=raw "$c")
  if fixid "${f[1]}"; then f[0]=$ME_NAME f[1]=$ME_EMAIL; fi
  if fixid "${f[4]}"; then f[3]=$ME_NAME f[4]=$ME_EMAIL; fi
  MAP[$c]=$(GIT_AUTHOR_NAME="${f[0]}" GIT_AUTHOR_EMAIL="${f[1]}" GIT_AUTHOR_DATE="${f[2]}" \
    GIT_COMMITTER_NAME="${f[3]}" GIT_COMMITTER_EMAIL="${f[4]}" GIT_COMMITTER_DATE="${f[5]}" \
    git commit-tree -S "$(git rev-parse "$c^{tree}")" "${parents[@]}" -F "$TMP/msg")
  signed=$((signed + 1))
done < <(git rev-list --reverse --topo-order "$OLD_TIP")
NEW_TIP=${MAP[$OLD_TIP]}
ok "$signed re-signed, $kept kept"

say "Verifying commits"
# Author and committer with dates; identities to fix read as yours.
ident() {
  local an ae ad cn ce cd
  IFS='|' read -r an ae ad cn ce cd < <(git log -1 --format='%an|%ae|%ad|%cn|%ce|%cd' --date=raw "$1")
  if fixid "$ae"; then an=$ME_NAME ae=$ME_EMAIL; fi
  if fixid "$ce"; then cn=$ME_NAME ce=$ME_EMAIL; fi
  printf '%s|%s|%s|%s|%s|%s\n' "$an" "$ae" "$ad" "$cn" "$ce" "$cd"
}
for c in "${!MAP[@]}"; do
  n=${MAP[$c]}
  [ "$n" = "$c" ] && continue
  [ "$(git rev-parse "$c^{tree}")" = "$(git rev-parse "$n^{tree}")" ] || die "tree differs for $c"
  [ "$(ident "$c")" = "$(ident "$n")" ] || die "author/committer or dates differ for $c"
  ! wrong_ident "$n" || die "new commit $n for $c still has an identity to fix"
  [ "$(git cat-file commit "$c" | sed '1,/^$/d' | git hash-object --stdin)" = \
    "$(git cat-file commit "$n" | sed '1,/^$/d' | git hash-object --stdin)" ] || die "message differs for $c"
  good "$n" commit || die "new commit $n for $c is not signed by your key"
done
git diff --quiet "$OLD_TIP" "$NEW_TIP" || die "the rewritten tip's tree differs"
ok "trees, messages and dates identical; authors and committers identical except ${FIX_IDS[*]} → you; every commit signed"

# ---- tags ---------------------------------------------------------------------------------------
say "Planning tags"
declare -A TAG_TARGET TAG_TYPE PENDING_MSG
CHANGED_TAGS=()
while read -r t; do
  target=$(git rev-parse -q --verify "refs/tags/$t^{commit}" 2>/dev/null) || continue
  [ -n "${MAP[$target]:-}" ] || continue
  type=$(git cat-file -t "refs/tags/$t")
  keep=0
  if [ "${MAP[$target]}" = "$target" ] && { [ "$type" = commit ] || good "refs/tags/$t" tag; }; then
    keep=1
  fi
  # A kept tag is left alone, unless it differs from the remote's (PUSH_TAG): then it is pushed as is.
  if [ "$keep" = 1 ] && [ -z "${PUSH_TAG[$t]:-}" ]; then continue; fi
  TAG_TARGET[$t]=${MAP[$target]}
  TAG_TYPE[$t]=$type
  if [ "$keep" = 1 ]; then TAG_TYPE[$t]=push; fi
  CHANGED_TAGS+=("$t")
done < <(git for-each-ref --format='%(refname:short)' refs/tags)

# A commit a listed tag was made at may have been re-signed by an earlier run that held the tag
# back: find its copy on the branch, which keeps its tree, dates and message.
declare -A SAME_AS
SAME_AS_READ=0
same_key() { git log -1 --date=raw --format='%T|%ad|%cd|%s' "$1"; }
on_branch() { # on_branch <commit>: the branch commit it is, or its re-signed copy
  [ -n "${MAP[$1]:-}" ] && { echo "$1"; return; }
  if [ "$SAME_AS_READ" = 0 ]; then
    SAME_AS_READ=1
    while IFS= read -r line; do SAME_AS[${line#*|}]=${line%%|*}; done \
      < <(git log --date=raw --format='%H|%T|%ad|%cd|%s' "$OLD_TIP")
  fi
  local c=${SAME_AS[$(same_key "$1")]:-}
  [ -n "$c" ] && echo "$c"
}

PENDING=()
# Read from the branch tip, not the work tree, which may be an older main.
if git show "$OLD_TIP:scripts/release-tags.txt" > "$TMP/release-tags" 2>/dev/null; then
  while read -r t c msg; do
    case "$t" in '' | '#'*) continue ;; esac
    if grep -qxF "$t" <<<"$REMOTE_TAGS"; then continue; fi
    c=$(git rev-parse -q --verify "$c^{commit}") || die "release-tags.txt: commit of $t not found"
    b=$(on_branch "$c") || die "release-tags.txt: $t points outside $BRANCH ($(git log -1 --format='%h %s' "$c"))"
    PENDING+=("$t")
    PENDING_MSG[$t]=$msg
    if [ -z "${TAG_TARGET[$t]:-}" ]; then
      TAG_TARGET[$t]=${MAP[$b]}
      TAG_TYPE[$t]=new
      if git rev-parse -q --verify "refs/tags/$t" >/dev/null; then
        TAG_TYPE[$t]=$(git cat-file -t "refs/tags/$t")
        # Already made at its commit and signed (by an earlier run that held it back): push it as is.
        if [ "$(git rev-parse "refs/tags/$t^{commit}")" = "${TAG_TARGET[$t]}" ] &&
          { [ "${TAG_TYPE[$t]}" = commit ] || good "refs/tags/$t" tag; }; then
          TAG_TYPE[$t]=push
        fi
      fi
      CHANGED_TAGS+=("$t")
    fi
  done < "$TMP/release-tags"
fi
NEWEST=""
[ ${#PENDING[@]} -gt 0 ] && NEWEST=$(printf '%s\n' "${PENDING[@]}" | sort -V | tail -1)
BATCH=()
for t in "${CHANGED_TAGS[@]}"; do [ "$t" = "$NEWEST" ] || BATCH+=("$t"); done
for t in $(printf '%s\n' "${CHANGED_TAGS[@]}" | sort -V); do
  ok "$t → $(git rev-parse --short "${TAG_TARGET[$t]}") (${TAG_TYPE[$t]}$([ "$t" = "$NEWEST" ] && echo ', pushed alone: runs its release'))"
done
# A batch of 1-3 tags would run a workflow for each: hold it back, and push the newest pending tag
# alone (last) or nothing (manual); the held tags are printed to push by hand.
HELD=()
if [ ${#BATCH[@]} -ge 1 ] && [ ${#BATCH[@]} -le 3 ]; then
  HELD=("${BATCH[@]}")
  BATCH=()
  if [ -z "$SMALL_BATCH" ] && [ "$MODE" = push ] && [ "$YES" = 0 ]; then
    if [ -n "$NEWEST" ]; then
      read -r -p "    ${#HELD[@]} other tag(s) can't be batched. Push only $NEWEST [L], or push the tags by hand [m]? " answer </dev/tty
    else
      answer=m
    fi
    case "${answer,,}" in '' | l | last) SMALL_BATCH=last ;; m | manual) SMALL_BATCH=manual ;; *) die "stopped" ;; esac
  fi
  SMALL_BATCH=${SMALL_BATCH:-last}
  if [ "$SMALL_BATCH" = manual ] && [ -n "$NEWEST" ]; then
    HELD+=("$NEWEST")
    NEWEST=""
  fi
fi
case "${SMALL_BATCH:-last}" in last | manual) ;; *) die "--small-batch takes last or manual" ;; esac

say "Push plan"
ok "1. $MAIN: $(git rev-parse --short "$OLD_MAIN") → $(git rev-parse --short "$NEW_TIP") (force, with lease)"
[ "$SAME" = 1 ] || ok "2. $BRANCH: $(git rev-parse --short "$OLD_TIP") → $(git rev-parse --short "$NEW_TIP") (force, with lease)"
if [ ${#HELD[@]} -gt 0 ]; then
  ok "3. $(printf '%s\n' "${HELD[@]}" | sort -V | paste -sd ' ' -) held back (a push of 1-3 tags runs a workflow for each): push by hand"
else
  ok "3. ${#BATCH[@]} tag(s) in one push (no workflow runs)"
fi
[ -n "$NEWEST" ] && ok "4. $NEWEST alone (its release workflow runs)"
if [ "$MODE" = dry ]; then
  say "Dry run: nothing rewritten or pushed. Run again with --push to apply."
  exit 0
fi

# ---- apply -------------------------------------------------------------------------------------
if [ "$YES" = 0 ]; then
  what="$REMOTE/$MAIN"
  [ "$SAME" = 1 ] || what="$what, $REMOTE/$BRANCH"
  read -r -p "    Rewrite $what and ${#CHANGED_TAGS[@]} tag(s)? Type yes: " answer </dev/tty
  [ "$answer" = yes ] || die "stopped"
fi
STAMP=$(date +%Y%m%d%H%M%S)
BACKUP=refs/resign-backup/$STAMP
say "Backing up refs under $BACKUP"
git update-ref "$BACKUP/heads/$MAIN" "$OLD_MAIN"
git update-ref "$BACKUP/heads/$BRANCH" "$OLD_TIP"
while read -r ref obj; do git update-ref "$BACKUP/${ref#refs/}" "$obj"; done \
  < <(git for-each-ref --format='%(refname) %(objectname)' refs/tags)

say "Creating tags"
for t in "${CHANGED_TAGS[@]}"; do
  target=${TAG_TARGET[$t]}
  case "${TAG_TYPE[$t]}" in
    commit) git update-ref "refs/tags/$t" "$target" ;;
    tag)
      git cat-file tag "refs/tags/$t" | sed '1,/^$/d' |
        sed -E '/^-----BEGIN (PGP|SSH) SIGNATURE-----$/,$d' > "$TMP/tagmsg"
      [ -s "$TMP/tagmsg" ] || printf '%s\n' "${PENDING_MSG[$t]:-$t}" > "$TMP/tagmsg"
      mapfile -d '' f < <(git for-each-ref --format='%(taggername)%00%(taggeremail)%00%(taggerdate:raw)%00' "refs/tags/$t")
      email=${f[1]#<}
      email=${email%>}
      if fixid "$email"; then f[0]=$ME_NAME email=$ME_EMAIL; fi
      GIT_COMMITTER_NAME="${f[0]}" GIT_COMMITTER_EMAIL="$email" GIT_COMMITTER_DATE="${f[2]}" \
        git tag -s -f --cleanup=verbatim -F "$TMP/tagmsg" "$t" "$target" >/dev/null
      ;;
    new) git tag -s -m "${PENDING_MSG[$t]}" "$t" "$target" ;;
    push) ;;
  esac
  case "${TAG_TYPE[$t]}" in commit | push) ;; *) good "refs/tags/$t" tag || die "tag $t is not signed by your key" ;; esac
done
ok "${#CHANGED_TAGS[@]} tag(s) ready"

say "Pushing"
git push --force-with-lease="refs/heads/$MAIN:$OLD_MAIN" "$REMOTE" "$NEW_TIP:refs/heads/$MAIN"
[ "$SAME" = 1 ] ||
  git push --force-with-lease="refs/heads/$BRANCH:$OLD_TIP" "$REMOTE" "$NEW_TIP:refs/heads/$BRANCH"
if [ ${#BATCH[@]} -gt 0 ]; then
  refs=()
  for t in "${BATCH[@]}"; do refs+=("+refs/tags/$t:refs/tags/$t"); done
  git push "$REMOTE" "${refs[@]}"
fi
[ -n "$NEWEST" ] && git push "$REMOTE" "+refs/tags/$NEWEST:refs/tags/$NEWEST"

# Move the local branches; the checked-out one moves with its work tree (same tree, so no changes).
for b in "$MAIN" "$BRANCH"; do
  if [ "$b" = "$CURRENT" ]; then git reset --quiet --keep "$NEW_TIP"; else git update-ref "refs/heads/$b" "$NEW_TIP"; fi
done
git fetch --quiet --no-tags "$REMOTE"
say "Done"
ok "$MAIN and $BRANCH are $(git rev-parse --short "$NEW_TIP"); other clones: git fetch && git reset --hard $REMOTE/$MAIN"
ok "undo: git push --force $REMOTE $BACKUP/heads/$MAIN:refs/heads/$MAIN (and the tags under $BACKUP/tags)"
if [ ${#HELD[@]} -gt 0 ]; then
  say "Tags not pushed"
  ok "Each push runs its release.yml, which releases only a tag that has no release yet:"
  for t in $(printf '%s\n' "${HELD[@]}" | sort -V); do
    ok "git push --force $REMOTE refs/tags/$t:refs/tags/$t"
  done
fi
