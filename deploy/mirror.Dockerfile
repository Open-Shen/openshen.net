# The GitHub to GitLab mirror, once an hour. Alpine is multi-arch, so this builds on arm64 too.
FROM alpine:3.22
RUN apk add --no-cache git
COPY --chmod=755 scripts/mirror.sh /usr/local/bin/mirror
VOLUME /cache
ENV MIRROR_CACHE=/cache
CMD ["/bin/sh", "-c", "while :; do mirror; sleep 3600; done"]
