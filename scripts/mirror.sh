#!/bin/sh
# Mirrors private GitHub repositories to GitLab: every branch and tag, deletions included.
# GITHUB_TOKEN reads the sources, GITLAB_TOKEN (write_repository) pushes. Run it hourly.
set -u

: "${GITHUB_TOKEN:?GITHUB_TOKEN is required}" "${GITLAB_TOKEN:?GITLAB_TOKEN is required}"
export GITHUB_TOKEN GITLAB_TOKEN GIT_TERMINAL_PROMPT=0

# Space-separated `<github owner/repo>=<gitlab group/project>` pairs.
MIRRORS=${MIRRORS:-"Open-Shen/client=ys4e/open-shen-client Open-Shen/protocol=ys4e/open-shen-protocol Open-Shen/resources=ys4e/open-shen-resources Open-Shen/tools=ys4e/open-shen-tools"}
# ys4e/open-shen is public and Open Shen's history tracks resources/keys: check first.
if [ "${MIRROR_OPEN_SHEN:-false}" = true ]; then
    MIRRORS="$MIRRORS Magix-Archive/Open-Shen=ys4e/open-shen"
fi
GITHUB_URL=${GITHUB_URL:-https://github.com}
GITLAB_URL=${GITLAB_URL:-https://gitlab.com}
CACHE=${MIRROR_CACHE:-${XDG_CACHE_HOME:-$HOME/.cache}/open-shen-mirror}

# Tokens reach git through the helper's environment, never a command line or a remote URL.
helper='!f() { test "$1" = get || exit 0; while read -r l; do case "$l" in host=github.com) printf "username=x-access-token\npassword=%s\n" "$GITHUB_TOKEN";; host=gitlab.com) printf "username=oauth2\npassword=%s\n" "$GITLAB_TOKEN";; esac; done; }; f'

git_() {
    git -c credential.helper= -c credential.helper="$helper" \
        -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=60 "$@"
}

status=0
for pair in $MIRRORS; do
    src=${pair%%=*}
    dst=${pair#*=}
    repo="$CACHE/$(printf %s "$src" | tr / _).git"
    # Branches and tags only: GitHub's refs/pull/* would be refused by GitLab.
    if git init -q --bare "$repo" \
        && git_ --git-dir="$repo" fetch -q --prune "$GITHUB_URL/$src.git" \
            '+refs/heads/*:refs/heads/*' '+refs/tags/*:refs/tags/*' \
        && git --git-dir="$repo" for-each-ref --count=1 refs/heads | grep -q . \
        && git_ --git-dir="$repo" push -q --prune "$GITLAB_URL/$dst.git" \
            '+refs/heads/*:refs/heads/*' '+refs/tags/*:refs/tags/*'; then
        echo "mirrored $src -> $dst"
    else
        echo "failed $src -> $dst" >&2
        status=1
    fi
done
exit "$status"
