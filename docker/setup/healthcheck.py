
#!/usr/bin/env python3

import json
import subprocess
import time
import urllib.error
import urllib.request

from common import check_docker, detect_local_ip


PORT = 2222
PATH = "/healthCheck"
INTERVAL = 3


def ask_server_ip() -> str:
    while True:
        value = input(
            "\nIP da máquina que recebe os health checks (x = esta máquina): "
        ).strip()

        if value.lower() == "x":
            return detect_local_ip()

        if value:
            return value

        print("Informe um IP ou digite x.")


def get_containers() -> list[str]:
    result = subprocess.run(
        ["docker", "ps", "--format", "{{.Names}}"],
        capture_output=True,
        text=True,
        check=True,
    )

    return result.stdout.splitlines()


def get_cpu_usage(name: str) -> str | None:
    result = subprocess.run(
        [
            "docker",
            "stats",
            name,
            "--no-stream",
            "--format",
            "{{.CPUPerc}}",
        ],
        capture_output=True,
        text=True,
        check=True,
    )

    value = result.stdout.strip().removesuffix("%")

    try:
        float(value)
        return value
    except ValueError:
        return None


def send_healthcheck(endpoint: str, name: str, cpu_usage: str) -> None:
    payload = json.dumps({
        "nome": name,
        "uso": float(cpu_usage),
    }).encode("utf-8")

    request = urllib.request.Request(
        endpoint,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=5):
            print(f"Enviado: {name} -> {cpu_usage}%")
    except (urllib.error.URLError, TimeoutError) as error:
        print(f"Falha ao enviar {name}: {error}")


def process_container(endpoint: str, name: str) -> None:
    try:
        cpu_usage = get_cpu_usage(name)

        if cpu_usage is not None:
            send_healthcheck(endpoint, name, cpu_usage)

    except subprocess.CalledProcessError as error:
        print(f"Falha ao consultar CPU de {name}: {error}")


def main() -> None:
    check_docker()

    server_ip = ask_server_ip()
    endpoint = f"http://{server_ip}:{PORT}{PATH}"

    print(f"\nEndpoint: {endpoint}")
    print("Monitoramento iniciado. Pressione Ctrl+C para encerrar.\n")

    try:
        while True:
            containers = get_containers()

            if not containers:
                print("Nenhum container rodando...")
                time.sleep(INTERVAL)
                continue

            print("--- Iniciando coleta paralela ---")

            from concurrent.futures import ThreadPoolExecutor

            with ThreadPoolExecutor(max_workers=len(containers)) as executor:
                for name in containers:
                    executor.submit(process_container, endpoint, name)

            print("--- Ciclo concluído ---")
            time.sleep(INTERVAL)

    except KeyboardInterrupt:
        print("\nMonitoramento encerrado.")


if __name__ == "__main__":
    main()
