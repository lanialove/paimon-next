#!/usr/bin/env bash
set -euo pipefail

publisher="$(dirname "$0")/publish.sh"
fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
export PAIMON_NEXT_ROOT="$fixture/site"

create_release() {
    local id=$1
    local version="$fixture/$id"
    local assets="$version/assets"
    mkdir -p "$assets"
    printf '<html>%s</html>\n' "$id" > "$version/index.html"
    printf '%s\n' "$id" > "$assets/Page-$2.js"
    printf '%s\n' "$id" > "$assets/Page-$2.css"
    if [[ $id == first ]]; then
        touch -t 202001010000 "$assets/Page-$2.js"
        printf 'old public asset\n' > "$assets/logo.svg"
    fi
    tar -czf "$version.tar.gz" -C "$version" .
}

create_release first Abcdefg1
create_release second _bcdefg2
create_release third -bcdefg3
bash "$publisher" publish first "$fixture/first.tar.gz"
mkdir -p "$PAIMON_NEXT_ROOT/releases/legacy/assets"
touch -t 202001010000 "$PAIMON_NEXT_ROOT/releases/legacy/assets/Expired-12345678.js"
printf 'recent legacy build\n' > "$PAIMON_NEXT_ROOT/releases/legacy/assets/Legacy-12345678.js"
touch -t 202001010000 "$PAIMON_NEXT_ROOT/build-assets/first"
bash "$publisher" publish second "$fixture/second.tar.gz"
bash "$publisher" publish third "$fixture/third.tar.gz"

current="$PAIMON_NEXT_ROOT/current"
[[ $(< "$current/index.html") == '<html>third</html>' ]]
for asset in Page-Abcdefg1.js Page-Abcdefg1.css Page-_bcdefg2.js Page--bcdefg3.js Legacy-12345678.js; do
    [[ -s "$current/assets/$asset" ]]
done
[[ ! -e "$current/assets/Expired-12345678.js" ]]
[[ ! -e "$current/assets/logo.svg" ]]

bash "$publisher" rollback first
[[ $(< "$current/index.html") == '<html>first</html>' ]]
[[ -s "$current/assets/Page--bcdefg3.js" ]]
bash "$publisher" publish third "$fixture/third.tar.gz"
[[ $(< "$current/index.html") == '<html>third</html>' ]]
[[ -s "$current/assets/Page-Abcdefg1.js" ]]

touch -t 202001010000 "$PAIMON_NEXT_ROOT/build-assets/first"
create_release fourth abcdefg4
bash "$publisher" publish fourth "$fixture/fourth.tar.gz"
[[ -s "$current/assets/Page--bcdefg3.js" ]]
[[ ! -e "$current/assets/Page-Abcdefg1.js" ]]
