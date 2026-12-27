#!/usr/bin/env bash
set -euo pipefail

root=${PAIMON_NEXT_ROOT:-/opt/paimon/next}
command=${1:-}

validate_release_id() {
    [[ $1 =~ ^[A-Za-z0-9][A-Za-z0-9._-]+$ ]] || {
        printf 'Invalid release id: %s\n' "$1" >&2
        exit 2
    }
}

# The server runs GNU tools, while the test of this script also runs on macOS
# (bash 3.2 and BSD tools), so only features common to both are used here.
hashed_asset='^[^/]+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+$'

list_build_assets() {
    local asset_dir=$1
    shift
    [[ -d $asset_dir ]] || return 0
    local path
    find "$asset_dir" -maxdepth 1 -type f "$@" -print0 | while IFS= read -r -d '' path; do
        if [[ ${path##*/} =~ $hashed_asset ]]; then printf '%s\0' "${path##*/}"; fi
    done
}

link_assets() {
    local source_dir=$1 asset_dir=$2 name
    while IFS= read -r -d '' name; do
        [[ -e $asset_dir/$name ]] || ln -- "$source_dir/$name" "$asset_dir/$name"
    done
}

# Replaces the "current" link itself; a plain mv would move the new link into its target.
replace_link() {
    if mv --version > /dev/null 2>&1; then
        mv -Tf "$1" "$2"
    else
        mv -fh "$1" "$2"
    fi
}

remember_build() {
    local release_dir=$1
    local inventory="$root/build-assets/${release_dir##*/}"
    mkdir -p "$root/build-assets"
    if [[ ! -f $inventory ]]; then
        list_build_assets "$release_dir/assets" > "$inventory.tmp.$$"
        mv -f "$inventory.tmp.$$" "$inventory"
    fi
    touch -- "$inventory"
}

retain_recent_assets() {
    local release_dir=$1
    local asset_dir="$release_dir/assets"
    local source inventory
    mkdir -p "$asset_dir"

    for source in "$root"/releases/*; do
        [[ -d $source/assets && $source != "$release_dir" ]] || continue
        inventory="$root/build-assets/${source##*/}"
        if [[ -f $inventory ]]; then
            # Inventories contain only the original build, dated when it was last served.
            [[ -n $(find "$inventory" -mtime -7 -print) ]] || continue
            link_assets "$source/assets" "$asset_dir" < "$inventory"
        else
            # Builds published before inventories existed still have their original files.
            link_assets "$source/assets" "$asset_dir" < <(list_build_assets "$source/assets" -mtime -7)
        fi
    done
}

switch_release() {
    local release_dir=$1
    local next_link="$root/.current.$$"

    [[ -s "$release_dir/index.html" ]] || {
        printf 'Release has no index.html: %s\n' "$release_dir" >&2
        exit 1
    }
    remember_build "$release_dir"
    if [[ -L $root/current ]]; then
        remember_build "$(readlink -f "$root/current")"
    fi
    retain_recent_assets "$release_dir"
    ln -s "$release_dir" "$next_link"
    replace_link "$next_link" "$root/current"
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
