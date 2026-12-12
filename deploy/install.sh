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

# Kept from the last run, since the databases already hold the old passwords.
secret() {
    value=$(previous "$1")
    if [ -z "$value" ]; then
        if $DOCKER volume inspect open-shen-one_accounts-pg >/dev/null 2>&1 ||
            $DOCKER volume inspect open-shen-one_region-pg >/dev/null 2>&1; then
            die "$dir/.env is missing its passwords, but the databases still hold the old ones; restore the old .env into $dir, or remove the volumes open-shen-one_accounts-pg and open-shen-one_region-pg to start over (this deletes all accounts)"
        fi
        value=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
    fi
    echo "$value"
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
    existing=$($DOCKER ps -a --filter label=com.docker.compose.project=open-shen-one \
        --format '{{.Label "com.docker.compose.project.working_dir"}}' | head -n 1)
    ask "Install folder" "${existing:-${OPEN_SHEN_DIR:-$dir}}"
    case $REPLY in \~/*) REPLY=$HOME/${REPLY#\~/} ;; esac
    mkdir -p "$REPLY"
    dir=$(cd "$REPLY" && pwd)
    work=$dir/.download
    mkdir -p "$work"
    registry=${OPEN_SHEN_REGISTRY:-$(previous OPEN_SHEN_REGISTRY)}
    tag=${OPEN_SHEN_TAG:-$(previous OPEN_SHEN_TAG)}

    host=${OPEN_SHEN_HOST:-$(previous OPEN_SHEN_HOST)}
    [ -n "$host" ] || host=$(ip route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([^ ]*\).*/\1/p')
    ask "Address players reach this machine on" "${host:-127.0.0.1}"
    host=$REPLY
    case $host in *:*) die "IPv6 addresses don't work here; use an IPv4 address or a hostname" ;; esac
    http_port=${OPEN_SHEN_HTTP_PORT:-$(previous OPEN_SHEN_HTTP_PORT)}
    ask "HTTP port (TCP)" "${http_port:-8080}"
    http_port=$REPLY
    game_port=${OPEN_SHEN_GAME_PORT:-$(previous OPEN_SHEN_GAME_PORT)}
    ask "Game port (UDP)" "${game_port:-22102}"
    game_port=$REPLY
    default=y
    [ "$(previous OPEN_SHEN_AUTO_CREATE)" != false ] || default=n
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
    game_version=$(sed -n 's/^client_version *= *"\([0-9]*\.[0-9]*\).*/\1/p' "$dir/pack/$version/pack.toml" | head -n 1)
    [ -n "$game_version" ] || die "can't read client_version from $dir/pack/$version/pack.toml"

    admin_token=$(secret OPEN_SHEN_ADMIN_TOKEN)
    nats_token=$(secret OPEN_SHEN_NATS_TOKEN)
    accounts_db_password=$(secret OPEN_SHEN_ACCOUNTS_DB_PASSWORD)
    region_db_password=$(secret OPEN_SHEN_REGION_DB_PASSWORD)

    # Rewritten on every run; open-shen.toml is yours and only written once.
    (
        umask 077
        cat >"$dir/.env" <<EOF
OPEN_SHEN_REGISTRY=${registry:-ghcr.io/kingrainbow44}
OPEN_SHEN_TAG=${tag:-latest}
OPEN_SHEN_PACK_VERSION=$version
OPEN_SHEN_GAME_VERSION=$game_version
OPEN_SHEN_HOST=$host
OPEN_SHEN_HTTP_PORT=$http_port
OPEN_SHEN_GAME_PORT=$game_port
OPEN_SHEN_AUTO_CREATE=$auto_create
OPEN_SHEN_ADMIN_TOKEN=$admin_token
OPEN_SHEN_NATS_TOKEN=$nats_token
OPEN_SHEN_ACCOUNTS_DB_PASSWORD=$accounts_db_password
OPEN_SHEN_REGION_DB_PASSWORD=$region_db_password
EOF
    )
    chmod 600 "$dir/.env"

    # The gate wants an IP in advertise_host; a name goes in advertise_domain.
    case $host in *[!0-9.]*) advertise=DOMAIN ;; *) advertise=HOST ;; esac
    sed "s/ADVERTISE_HOST/ADVERTISE_$advertise/" >"$dir/compose.yaml" <<'EOF'
# Written by https://one.openshen.net on every run; your settings go in open-shen.toml.
name: open-shen-one

networks:
    open-shen: {}
    # Postgres stays off the network the servers share with Caddy and NATS.
    accounts: {}
    region: {}

x-server: &server
    restart: unless-stopped
    stop_grace_period: 100s
    networks: [open-shen]
    volumes: ["./open-shen.toml:/etc/open-shen/open-shen.toml:ro"]
    environment: &env
        OPEN_SHEN__BROKER__KIND: nats
        OPEN_SHEN__BROKER__NATS__URLS: '["nats://nats:4222"]'
        OPEN_SHEN__BROKER__NATS__TOKEN: ${OPEN_SHEN_NATS_TOKEN}
        OPEN_SHEN__SERVER__REGION: main
        OPEN_SHEN__SERVER__ID: 1
        RUST_LOG: ${OPEN_SHEN_RUST_LOG:-info}

x-health: &health
    interval: 10s
    timeout: 5s
    retries: 3
    start_period: 30s

x-after-node: &after-node
    node: { condition: service_healthy }

services:
    nats:
        image: nats:2.15-alpine
        restart: unless-stopped
        command: ["-c", "/etc/nats/nats.conf"]
        environment: { NATS_TOKEN: "${OPEN_SHEN_NATS_TOKEN}" }
        volumes: ["./nats.conf:/etc/nats/nats.conf:ro"]
        networks: [open-shen]
        healthcheck: { <<: *health, test: ["CMD", "wget", "-qO-", "http://127.0.0.1:8222/healthz"] }

    accounts-db:
        image: postgres:18-alpine
        restart: unless-stopped
        environment:
            POSTGRES_DB: accounts
            POSTGRES_USER: open_shen
            POSTGRES_PASSWORD: ${OPEN_SHEN_ACCOUNTS_DB_PASSWORD}
        # Postgres 18 keeps its data in a versioned folder below this mount, not at it.
        volumes: ["accounts-pg:/var/lib/postgresql"]
        networks: [accounts]
        healthcheck: { <<: *health, test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-U", "open_shen", "-d", "accounts"] }

    region-db:
        image: postgres:18-alpine
        restart: unless-stopped
        environment:
            POSTGRES_DB: region
            POSTGRES_USER: open_shen
            POSTGRES_PASSWORD: ${OPEN_SHEN_REGION_DB_PASSWORD}
        volumes: ["region-pg:/var/lib/postgresql"]
        networks: [region]
        healthcheck: { <<: *health, test: ["CMD", "pg_isready", "-h", "127.0.0.1", "-U", "open_shen", "-d", "region"] }

    sdk:
        <<: *server
        image: ${OPEN_SHEN_REGISTRY}/open-shen/sdk:${OPEN_SHEN_TAG}
        networks: [open-shen, accounts]
        volumes:
            - ./open-shen.toml:/etc/open-shen/open-shen.toml:ro
            - ./pack/${OPEN_SHEN_PACK_VERSION}:/pack:ro
        environment:
            <<: *env
            OPEN_SHEN__SDK__DATABASE__URL: postgres://open_shen:${OPEN_SHEN_ACCOUNTS_DB_PASSWORD}@accounts-db/accounts
            # The client asks sdk for a gate before it logs in.
            OPEN_SHEN__SDK__GATE_ADDRESS: ${OPEN_SHEN_HOST}:${OPEN_SHEN_GAME_PORT}
            OPEN_SHEN__SDK__AUTO_CREATE: ${OPEN_SHEN_AUTO_CREATE}
            OPEN_SHEN__SDK__REGIONS: '["main"]'
            # The mall's crystal and Welkin tiers come from the pack.
            OPEN_SHEN__SDK__PACK_PATH: /pack
            OPEN_SHEN__SDK__HTTP__LISTEN: 0.0.0.0:8080
            # The port isn't published, so only containers can be the proxy.
            OPEN_SHEN__SDK__HTTP__TRUSTED_PROXIES: '["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"]'
        depends_on:
            nats: { condition: service_healthy }
            accounts-db: { condition: service_healthy }
        healthcheck: { <<: *health, test: ["CMD", "curl", "-fsS", "http://127.0.0.1:8080/healthz"] }

    dispatch:
        <<: *server
        image: ${OPEN_SHEN_REGISTRY}/open-shen/dispatch:${OPEN_SHEN_TAG}
        environment:
            <<: *env
            OPEN_SHEN__DISPATCH__PUBLIC_URL: http://${OPEN_SHEN_HOST}:${OPEN_SHEN_HTTP_PORT}
            OPEN_SHEN__DISPATCH__REGIONS__MAIN__TITLE: Open Shen
            OPEN_SHEN__DISPATCH__REGIONS__MAIN__ACCEPT_VERSIONS: '["${OPEN_SHEN_GAME_VERSION}"]'
            OPEN_SHEN__DISPATCH__HTTP__LISTEN: 0.0.0.0:8081
            OPEN_SHEN__DISPATCH__HTTP__TRUSTED_PROXIES: '["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"]'
        depends_on:
            nats: { condition: service_healthy }
        healthcheck: { <<: *health, test: ["CMD", "curl", "-fsS", "http://127.0.0.1:8081/healthz"] }

    node:
        <<: *server
        image: ${OPEN_SHEN_REGISTRY}/open-shen/node:${OPEN_SHEN_TAG}
        depends_on:
            nats: { condition: service_healthy }
        healthcheck: { <<: *health, test: ["CMD", "open-shen-node", "--health"] }

    dbgate:
        <<: *server
        image: ${OPEN_SHEN_REGISTRY}/open-shen/dbgate:${OPEN_SHEN_TAG}
        networks: [open-shen, region]
        environment:
            <<: *env
            OPEN_SHEN__DBGATE__DATABASE__URL: postgres://open_shen:${OPEN_SHEN_REGION_DB_PASSWORD}@region-db/region
        depends_on:
            <<: *after-node
            region-db: { condition: service_healthy }
        healthcheck: { <<: *health, test: ["CMD", "open-shen-dbgate", "--health"] }

    game:
        <<: *server
        image: ${OPEN_SHEN_REGISTRY}/open-shen/game:${OPEN_SHEN_TAG}
        # Merge keys don't reach into lists, so the config mount is repeated.
        volumes:
            - ./open-shen.toml:/etc/open-shen/open-shen.toml:ro
            - ./pack/${OPEN_SHEN_PACK_VERSION}:/pack:ro
        environment:
            <<: *env
            OPEN_SHEN__RESOURCES__PATH: /pack
            OPEN_SHEN__GAME__TUNNEL__LISTEN: tcp:0.0.0.0:22301
            OPEN_SHEN__GAME__TUNNEL__ADVERTISE: tcp:game:22301
        depends_on:
            <<: *after-node
            dbgate: { condition: service_healthy }
        # The game answers its ping only once the pack is loaded.
        healthcheck: { <<: *health, test: ["CMD", "open-shen-game", "--health"], start_period: 300s }

    gate:
        <<: *server
        image: ${OPEN_SHEN_REGISTRY}/open-shen/gate:${OPEN_SHEN_TAG}
        # IPv4 only: Docker's IPv6 proxy hides every player behind the gateway address.
        ports: ["0.0.0.0:${OPEN_SHEN_GAME_PORT}:22102/udp"]
        environment:
            <<: *env
            OPEN_SHEN__GATE__LISTEN: 0.0.0.0:22102
            OPEN_SHEN__GATE__ADVERTISE_HOST: ${OPEN_SHEN_HOST}
            OPEN_SHEN__GATE__ADVERTISE_PORT: ${OPEN_SHEN_GAME_PORT}
        depends_on:
            <<: *after-node
            game: { condition: service_healthy }
        healthcheck: { <<: *health, test: ["CMD", "open-shen-gate", "--health"] }

    multi:
        <<: *server
        image: ${OPEN_SHEN_REGISTRY}/open-shen/multi:${OPEN_SHEN_TAG}
        # Multi reads its mail and social caps from the pack's const table.
        volumes:
            - ./open-shen.toml:/etc/open-shen/open-shen.toml:ro
            - ./pack/${OPEN_SHEN_PACK_VERSION}:/pack:ro
        environment:
            <<: *env
            OPEN_SHEN__RESOURCES__PATH: /pack
            OPEN_SHEN__MULTI__SERVICES: '["mail", "social", "offline", "activity", "blueprint", "mp", "match", "gcg"]'
        depends_on:
            <<: *after-node
            dbgate: { condition: service_healthy }
        healthcheck: { <<: *health, test: ["CMD", "open-shen-multi", "--health"] }

    admin:
        <<: *server
        image: ${OPEN_SHEN_REGISTRY}/open-shen/admin:${OPEN_SHEN_TAG}
        volumes:
            - ./open-shen.toml:/etc/open-shen/open-shen.toml:ro
            - admin-tls:/admin-tls
        environment:
            <<: *env
            OPEN_SHEN__ADMIN__LISTEN: 0.0.0.0:22400
            OPEN_SHEN__ADMIN__TLS__DIR: /admin-tls
            OPEN_SHEN__ADMIN__TOKENS: '[{ name = "ops", token_env = "ADMIN_TOKEN", permissions = "*" }]'
            ADMIN_TOKEN: ${OPEN_SHEN_ADMIN_TOKEN}
        depends_on: *after-node
        healthcheck: { <<: *health, test: ["CMD", "open-shen-admin", "--health"] }

    # Never started by up: docker compose run --rm cli <args>
    cli:
        image: ${OPEN_SHEN_REGISTRY}/open-shen/cli:${OPEN_SHEN_TAG}
        profiles: ["tools"]
        networks: [open-shen]
        volumes: ["admin-tls:/admin-tls:ro"]
        environment:
            OPEN_SHEN_ADMIN_ENDPOINT: https://admin:22400
            OPEN_SHEN_ADMIN_CA: /admin-tls/cert.pem
            OPEN_SHEN_ADMIN_TOKEN: ${OPEN_SHEN_ADMIN_TOKEN}
        # Healthy, not just started: admin writes cert.pem before it serves.
        depends_on: { admin: { condition: service_healthy } }

    proxy:
        image: caddy:2.11-alpine
        restart: unless-stopped
        ports: ["0.0.0.0:${OPEN_SHEN_HTTP_PORT}:80"]
        volumes: ["./Caddyfile:/etc/caddy/Caddyfile:ro"]
        networks: [open-shen]
        depends_on:
            sdk: { condition: service_healthy }
            dispatch: { condition: service_healthy }

volumes:
    accounts-pg: {}
    region-pg: {}
    admin-tls: {}
EOF

    # NATS reads the token from its env; max_payload is the broker's 10 MiB.
    cat >"$dir/nats.conf" <<'EOF'
port: 4222
http_port: 8222
max_payload: 10MB
authorization {
    token: $NATS_TOKEN
}
EOF

    cat >"$dir/Caddyfile" <<'EOF'
{
    servers {
        # Caddy 2.11 drops request headers holding an underscore unless they're listed here.
        expected_underscore_headers x-rpc-device_id
    }
}

:80 {
    request_header -CF-Connecting-IP
    @dispatch path /query_region_list /query_cur_region /query_cur_region/* /query_security_file
    reverse_proxy @dispatch dispatch:8081
    reverse_proxy sdk:8080
}
EOF

    if [ ! -f "$dir/open-shen.toml" ]; then
        cat >"$dir/open-shen.toml" <<'EOF'
# compose.yaml sets everything, and keys you add here are kept.
EOF
    fi

    # Compose prefers our env to .env, and the answers may differ from the presets.
    unset OPEN_SHEN_HOST OPEN_SHEN_HTTP_PORT OPEN_SHEN_GAME_PORT
    say "Starting Open Shen (the first start loads the resources, give it a minute)"
    if ! $DOCKER compose -f "$dir/compose.yaml" --profile tools pull --quiet; then
        printf 'warning: %s\n' "couldn't pull the latest server images, using the ones already here" >&2
        for image in $($DOCKER compose -f "$dir/compose.yaml" --profile tools config --images); do
            $DOCKER image inspect "$image" >/dev/null 2>&1 || $DOCKER pull -q "$image" >/dev/null ||
                die "couldn't download the server image $image"
        done
    fi
    $DOCKER compose -f "$dir/compose.yaml" up -d --wait --wait-timeout 900 --remove-orphans ||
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
