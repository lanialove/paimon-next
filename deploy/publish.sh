#!/usr/bin/env bash
set -euo pipefail

root=/opt/paimon/next
command=${1:-}

validate_release_id() {
    [[ $1 =~ ^[A-Za-z0-9][A-Za-z0-9._-]+$ ]] || {
        printf 'Invalid release id: %s\n' "$1" >&2
        exit 2
    }
}

switch_release() {
    local release_dir=$1
    local next_link="$root/.current.$$"

    [[ -s "$release_dir/index.html" ]] || {
        printf 'Release has no index.html: %s\n' "$release_dir" >&2
        exit 1
    }
    ln -s "$release_dir" "$next_link"
    mv -Tf "$next_link" "$root/current"
}

case "$command" in
    publish)
        release_id=${2:-}
        archive=${3:-}
        validate_release_id "$release_id"
        [[ -f $archive ]] || {
            printf 'Archive not found: %s\n' "$archive" >&2
            exit 2
        }

        release_dir="$root/releases/$release_id"
        staging_dir="$root/releases/.$release_id.tmp.$$"
        mkdir -p "$root/releases"
        trap 'rm -rf "$staging_dir"' EXIT
        mkdir "$staging_dir"
        tar --no-same-owner --no-same-permissions -xzf "$archive" -C "$staging_dir"
        [[ -s "$staging_dir/index.html" ]] || {
            printf 'Archive has no index.html\n' >&2
            exit 1
        }

        if [[ ! -e $release_dir ]]; then
            mv "$staging_dir" "$release_dir"
        fi
        switch_release "$release_dir"
        ;;
    rollback)
        release_id=${2:-}
        validate_release_id "$release_id"
        switch_release "$root/releases/$release_id"
        ;;
    *)
        printf 'Usage: %s publish <release-id> <archive.tar.gz> | rollback <release-id>\n' "$0" >&2
        exit 2
        ;;
esac
