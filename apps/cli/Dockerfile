FROM golang:1.26-alpine AS builder

WORKDIR /src

RUN apk add --no-cache ca-certificates

COPY go.mod go.sum ./
RUN go mod download

COPY . .

ARG CADENCE_VERSION=dev
ARG CADENCE_COMMIT=unknown
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath \
    -ldflags="-s -w \
      -X github.com/TryCadence/Cadence/internal/version.Version=${CADENCE_VERSION} \
      -X github.com/TryCadence/Cadence/internal/version.GitCommit=${CADENCE_COMMIT}" \
    -o /out/cadence ./cmd/cadence

FROM alpine:3.20

# git is required at runtime to clone repositories for analysis
RUN apk add --no-cache ca-certificates tzdata git wget \
    && adduser -D -h /home/cadence cadence

COPY --from=builder /out/cadence /usr/local/bin/cadence

USER cadence
WORKDIR /home/cadence

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8000/health || exit 1

CMD ["cadence", "webhook", "--host", "0.0.0.0", "--port", "8000"]
