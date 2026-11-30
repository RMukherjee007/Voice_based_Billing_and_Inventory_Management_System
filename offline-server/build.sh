#!/bin/sh
# Run from any directory. The Go distribution includes the complete toolchain.
set -eu
cd "$(dirname "$0")"
mkdir -p bin
export CGO_ENABLED=0 GOOS=linux GO111MODULE=off GOPROXY=off GOTOOLCHAIN=local
for arch in amd64 arm64; do
  GOARCH="$arch" go build -trimpath -buildvcs=false -ldflags='-s -w -buildid=' -o "bin/server-$arch" main.go
done
