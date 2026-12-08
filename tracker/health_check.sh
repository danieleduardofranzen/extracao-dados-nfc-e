#!/bin/bash
ENDPOINT="http://localhost:2222/healthCheck"
process_container() {
    local NAME=$1
    CPU_USAGE=$(docker stats "$NAME" --no-stream --format "{{.CPUPerc}}" | sed 's/%//')
    if [ ! -z "$CPU_USAGE" ]; then
        curl -X POST "$ENDPOINT" \
             -H "Content-Type: application/json" \
             -d "{\"nome\": \"$NAME\", \"uso\": $CPU_USAGE}" \
             -s -o /dev/null
        echo "Enviado: $NAME -> $CPU_USAGE%"
    fi
}
while true; do
    CONTAINERS=$(docker ps --format "{{.Names}}")
    if [ -z "$CONTAINERS" ]; then
        echo "Nenhum container rodando..."
        sleep 3
        continue
    fi
    echo "--- Iniciando coleta paralela ---"
    for CONTAINER_NAME in $CONTAINERS
    do
        process_container "$CONTAINER_NAME" &
    done
    wait
    echo "--- Ciclo concluído ---"
    sleep 3
done