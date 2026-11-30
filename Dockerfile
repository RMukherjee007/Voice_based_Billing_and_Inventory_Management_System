FROM scratch
ARG TARGETARCH
COPY --chmod=0555 offline-server/bin/server-${TARGETARCH} /server
COPY public/ /site/
USER 65534:65534
EXPOSE 8080
ENTRYPOINT ["/server"]
