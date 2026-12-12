#!/bin/sh
# Sets up an Open Shen server: curl -fsSL https://one.openshen.net | sh
set -eu

AUTOPATCH=${OPEN_SHEN_AUTOPATCH:-https://autopatch.openshen.net}

say() { printf '==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

fetch() {
    if command -v curl >/dev/null 2>&1; then
        curl -fsSL -o "$2" "$1" || die "couldn't download $1"
    elif command -v wget >/dev/null 2>&1; then
        wget -qO "$2" "$1" || die "couldn't download $1"
    else
        die "curl or wget is needed"
    fi
}

# Sets REPLY to the answer, or to the default when nobody is there to ask.
ask() {
    REPLY=$2
    [ "$INTERACTIVE" = 1 ] || return 0
    printf '%s [%s] ' "$1" "$2" >/dev/tty
    read -r answer </dev/tty || answer=
    [ -z "$answer" ] || REPLY=$answer
}

confirm() {
    ask "$1 (y/n)" "$2"
    case $REPLY in [Yy]*) return 0 ;; *) return 1 ;; esac
}

# A setting from the last run, so running this again keeps it.
previous() {
    sed -n "s/^$1=//p" "$dir/.env" 2>/dev/null || true
}

docker_ok() {
    if docker info >/dev/null 2>&1; then
        DOCKER=docker
    elif [ -n "$SUDO" ] && $SUDO docker info >/dev/null 2>&1; then
        DOCKER="$SUDO docker"
    else
        return 1
    fi
}

install_docker() {
    [ "$SUDO" != false ] || die "installing Docker needs root; run this as root"
    say "Installing Docker"
    # get.docker.com refuses Arch, which packages Docker itself.
    if [ -f /etc/arch-release ]; then
        $SUDO pacman -Syu --needed --noconfirm docker docker-compose ||
            die "couldn't install Docker here; install it with your package manager, then run this again"
    else
        script=$(mktemp)
        fetch https://get.docker.com "$script"
        $SUDO sh "$script" ||
            die "couldn't install Docker here; install it with your package manager, then run this again"
        rm -f "$script"
    fi
}

# Most hosts have no jq, so sed picks the fields out.
manifest_field() {
    tr -d ' \t\r\n' <"$work/manifest.json" | tr '{' '\n' | sed -n "$1"
}

main() {
    # The container user reads the config and pack from the host.
    umask 022

    [ "$(uname -s)" = Linux ] || die "this sets up a Linux server; for the game on Windows, open https://one.openshen.net in a browser"
    case $(uname -m) in
        x86_64 | amd64) ;;
        *) die "the Open Shen image is only built for x86-64" ;;
    esac

    # Background and nohup runs can still open /dev/tty, and a read there hangs.
    TTY=0
    if (: </dev/tty) 2>/dev/null && { [ -t 1 ] || [ -t 2 ]; }; then
        TTY=1
    fi
    INTERACTIVE=0
    if [ "$TTY" = 1 ] && [ "${OPEN_SHEN_YES:-0}" != 1 ]; then
        INTERACTIVE=1
    fi

    SUDO=
    if [ "$(id -u)" != 0 ]; then
        if ! command -v sudo >/dev/null 2>&1; then
            SUDO=false
        elif [ "$TTY" = 1 ]; then
            SUDO=sudo
        else
            SUDO="sudo -n"
        fi
    fi

    if ! command -v docker >/dev/null 2>&1; then
        confirm "Docker isn't installed. Install it now?" y || die "Open Shen runs in Docker; install it and run this again"
        install_docker
    fi
    if ! docker_ok; then
        $SUDO systemctl enable --now docker >/dev/null 2>&1 || true
        docker_ok || die "can't reach Docker; start it, or run this as root or a member of the docker group"
    fi
    $DOCKER compose version >/dev/null 2>&1 || die "Docker Compose v2 is missing; install the docker-compose-plugin package"

    if [ "$(id -u)" = 0 ]; then dir=/opt/open-shen; else dir=$HOME/open-shen; fi
    existing=$($DOCKER ps -a --filter label=com.docker.compose.project=open-shen \
        --format '{{.Label "com.docker.compose.project.working_dir"}}' | head -n 1)
    ask "Install folder" "${existing:-${OPEN_SHEN_DIR:-$dir}}"
    case $REPLY in \~/*) REPLY=$HOME/${REPLY#\~/} ;; esac
    mkdir -p "$REPLY"
    dir=$(cd "$REPLY" && pwd)
    work=$dir/.download
    mkdir -p "$work"
    IMAGE=${OPEN_SHEN_IMAGE:-$(previous OPEN_SHEN_IMAGE)}
    [ -n "$IMAGE" ] || IMAGE=ghcr.io/kingrainbow44/open-shen:latest

    host=${OPEN_SHEN_HOST:-$(previous PUBLIC_HOST)}
    [ -n "$host" ] || host=$(ip route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([^ ]*\).*/\1/p')
    ask "Address players reach this machine on" "${host:-127.0.0.1}"
    host=$REPLY
    case $host in *:*) die "IPv6 addresses don't work here; use an IPv4 address or a hostname" ;; esac
    http_port=${OPEN_SHEN_HTTP_PORT:-$(previous HTTP_PORT)}
    ask "HTTP port (TCP)" "${http_port:-8080}"
    http_port=$REPLY
    game_port=${OPEN_SHEN_GAME_PORT:-$(previous GAME_PORT)}
    ask "Game port (UDP)" "${game_port:-22102}"
    game_port=$REPLY
    default=y
    [ "$(previous AUTO_CREATE)" != false ] || default=n
    auto_create=false
    if confirm "Make an account the first time someone logs in?" "$default"; then auto_create=true; fi

    say "Checking the latest server resources"
    fetch "$AUTOPATCH/manifest/resources" "$work/manifest.json"
    version=$(manifest_field 's/.*"latest":"\([^"]*\)".*/\1/p' | head -n 1)
    # It ends up in rm -rf paths.
    case $version in '' | *[!0-9A-Za-z.+-]* | .*) die "the resource list from $AUTOPATCH is unreadable" ;; esac
    sha=$(manifest_field "/\"version\":\"$version\"/s/.*\"sha256\":\"\([0-9a-f]*\)\".*/\1/p" | head -n 1)

    if [ -f "$dir/pack/$version/pack.toml" ]; then
        say "Server resources $version are already here"
    else
        say "Downloading server resources $version (about 100 MB)"
        fetch "$AUTOPATCH/resources/$version" "$work/resources.zip"
        [ -n "$sha" ] || die "the resource list from $AUTOPATCH has no checksum for $version"
        echo "$sha  $work/resources.zip" | sha256sum -c - >/dev/null 2>&1 || die "the resources download is corrupt; run this again"

        say "Unpacking server resources"
        rm -rf "$work/pack"
        mkdir -p "$work/pack" "$dir/pack"
        # Busybox, so the host needs no unzip.
        $DOCKER image inspect busybox >/dev/null 2>&1 || $DOCKER pull -q busybox >/dev/null
        set -- --user "$(id -u):$(id -g)"
        # Rootless Docker maps container root to us, any other uid can't write here.
        case $($DOCKER info --format '{{.SecurityOptions}}') in *rootless*) set -- ;; esac
        $DOCKER run --rm "$@" -v "$work:/work" busybox \
            unzip -q /work/resources.zip -d /work/pack
        [ -f "$work/pack/$version/pack.toml" ] || die "the resources archive has no $version/pack.toml"
        rm -rf "$dir/pack/$version"
        mv "$work/pack/$version" "$dir/pack/$version"
    fi

    token=$(previous ADMIN_TOKEN)
    [ -n "$token" ] || token=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')

    # Rewritten on every run; open-shen.toml is yours and only written once.
    (
        umask 077
        cat >"$dir/.env" <<EOF
OPEN_SHEN_IMAGE=$IMAGE
PACK_VERSION=$version
GAME_VERSION=$(echo "$version" | cut -d. -f1,2)
PUBLIC_HOST=$host
HTTP_PORT=$http_port
GAME_PORT=$game_port
AUTO_CREATE=$auto_create
ADMIN_TOKEN=$token
EOF
    )
    chmod 600 "$dir/.env"

    # The gate wants an IP in advertise_host; a name goes in advertise_domain.
    case $host in *[!0-9.]*) advertise=DOMAIN ;; *) advertise=HOST ;; esac
    sed "s/ADVERTISE_HOST/ADVERTISE_$advertise/" >"$dir/compose.yaml" <<'EOF'
# Written by https://one.openshen.net; settings live in .env and open-shen.toml.
name: open-shen

services:
    open-shen:
        image: ${OPEN_SHEN_IMAGE}
        command: ["open-shen"]
        restart: unless-stopped
        stop_grace_period: 100s
        ports: ["${HTTP_PORT}:8080", "${GAME_PORT}:22102/udp"]
        volumes:
            - ./open-shen.toml:/etc/open-shen/open-shen.toml:ro
            - ./pack/${PACK_VERSION}:/pack:ro
            - data:/data
        environment:
            OPEN_SHEN__GATE__ADVERTISE_HOST: ${PUBLIC_HOST}
            OPEN_SHEN__GATE__ADVERTISE_PORT: ${GAME_PORT}
            # The client asks sdk for a gate before it logs in.
            OPEN_SHEN__SDK__GATE_ADDRESS: ${PUBLIC_HOST}:${GAME_PORT}
            OPEN_SHEN__SDK__AUTO_CREATE: ${AUTO_CREATE}
            OPEN_SHEN__DISPATCH__PUBLIC_URL: http://${PUBLIC_HOST}:${HTTP_PORT}
            OPEN_SHEN__DISPATCH__REGIONS__MAIN__ACCEPT_VERSIONS: '["${GAME_VERSION}"]'
            # Loopback inside the container: docker compose exec open-shen open-shen-cli
            OPEN_SHEN__ADMIN__LISTEN: 127.0.0.1:22400
            OPEN_SHEN__ADMIN__TOKENS: '[{ name = "ops", token_env = "OPEN_SHEN_ADMIN_TOKEN", permissions = "*" }]'
            OPEN_SHEN_ADMIN_TOKEN: ${ADMIN_TOKEN}
            RUST_LOG: ${RUST_LOG:-info}
        healthcheck:
            test: ["CMD", "curl", "-fsS", "http://127.0.0.1:8080/healthz"]
            interval: 10s
            timeout: 5s
            retries: 3
            start_period: 120s

volumes:
    data: {}
EOF

    if [ ! -f "$dir/open-shen.toml" ]; then
        cat >"$dir/open-shen.toml" <<'EOF'
# compose.yaml sets dispatch.regions.main, so keep region "main".
[server]
region = "main"
id = 1

[resources]
path = "/pack"

[sdk]
regions = ["main"]

[sdk.http]
listen = "0.0.0.0:8080"

[sdk.database]
url = "sqlite:///data/accounts.db"

[dispatch.regions.main]
title = "Open Shen"

[gate]
listen = "0.0.0.0:22102"

[node]

[multi]
services = ["mail", "social", "offline", "activity", "blueprint", "mp", "match", "gcg"]

[dbgate.database]
url = "sqlite:///data/region-main.db"

[game]
EOF
    fi

    say "Starting Open Shen (the first start loads the resources, give it a minute)"
    $DOCKER compose -f "$dir/compose.yaml" pull --quiet ||
        $DOCKER image inspect "$IMAGE" >/dev/null 2>&1 ||
        die "couldn't download the server image $IMAGE"
    $DOCKER compose -f "$dir/compose.yaml" up -d --wait ||
        die "Open Shen didn't come up; see: $DOCKER compose -f $dir/compose.yaml logs"
    rm -rf "$work"
    for old in "$dir"/pack/*; do
        [ "$old" = "$dir/pack/$version" ] || rm -rf "$old"
    done

    cat <<EOF

Open Shen is running.
  Server address:  http://$host:$http_port
  Game traffic:    UDP $game_port
  Folder:          $dir
  Logs:            $DOCKER compose -f $dir/compose.yaml logs -f

Players outside this machine need TCP $http_port and UDP $game_port open in your firewall.
Run this again at any time to update.
EOF
    case $host in
        localhost | 127.* | 10.* | 192.168.* | 172.1[6-9].* | 172.2[0-9].* | 172.3[01].* | \
            100.6[4-9].* | 100.[7-9][0-9].* | 100.1[01][0-9].* | 100.12[0-7].*)
            cat <<EOF

Warning: $host is a private address, so players outside this network can't reach it.
Run this again with OPEN_SHEN_HOST set to the public address to change it.
EOF
            ;;
    esac
}

# Wrapped so a cut-off download runs nothing.
main "$@"
