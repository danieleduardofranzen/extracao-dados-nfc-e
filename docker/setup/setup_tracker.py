
#!/usr/bin/env python3

import re
import shutil
import socket
import subprocess
from pathlib import Path

from common import ROOT_DIR, check_docker, detect_local_ip


SCRIPT_DIR = Path(__file__).resolve().parent.parent
TRACKER_SOURCE_DIR = SCRIPT_DIR.parent / "tracker"
TRACKER_DIR = ROOT_DIR / "tracker"

CONTAINER_NAME = "tracker"
CONTAINER_PORT = 2222
HOST_PORT = 2222


def get_docker_ports_in_use() -> set[int]:
    result = subprocess.run(
        ["docker", "ps", "-a", "--format", "{{.Ports}}"],
        capture_output=True,
        text=True,
        check=False,
    )

    if result.returncode != 0:
        raise RuntimeError("Não foi possível consultar as portas do Docker.")

    return {
        int(port)
        for port in re.findall(r":(\d+)->", result.stdout)
    }


def is_port_available(port: int, docker_ports: set[int]) -> bool:
    if port in docker_ports:
        return False

    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.bind(("0.0.0.0", port))
            return True
    except OSError:
        return False


def copy_tracker(destination: Path) -> None:
    if not TRACKER_SOURCE_DIR.is_dir():
        raise FileNotFoundError(
            f"Pasta do tracker não encontrada: {TRACKER_SOURCE_DIR}"
        )

    source = TRACKER_SOURCE_DIR.resolve()
    target = TRACKER_DIR.resolve()

    if source == target or target in source.parents:
        raise RuntimeError(
            "A pasta de destino não pode estar dentro do código-fonte original."
        )

    shutil.copytree(
        TRACKER_SOURCE_DIR,
        destination / "app",
        ignore=shutil.ignore_patterns(
            "node_modules",
            ".git",
            ".DS_Store",
        ),
    )


def generate_compose(host_ip: str) -> str:
    return f"""name: tracker

services:
  tracker:
    image: node:20-alpine
    container_name: {CONTAINER_NAME}
    working_dir: /app
    environment:
      PORT: "{CONTAINER_PORT}"
    volumes:
      - ./app:/app
    command: sh -c "npm install && npm start"
    ports:
      - "{host_ip}:{HOST_PORT}:{CONTAINER_PORT}"
    restart: unless-stopped
"""


def run_command(
    command: list[str],
    directory: Path,
) -> bool:
    result = subprocess.run(
        command,
        cwd=directory,
        check=False,
    )

    return result.returncode == 0


def main() -> None:
    check_docker()

    print("=== Configuração do Tracker ===")
    print(f"Código-fonte: {TRACKER_SOURCE_DIR}")
    print(f"Diretório de execução: {TRACKER_DIR}")

    if not TRACKER_SOURCE_DIR.is_dir():
        print(f"\nPasta não encontrada: {TRACKER_SOURCE_DIR}")
        return

    if not (TRACKER_SOURCE_DIR / "package.json").is_file():
        print("\nArquivo package.json não encontrado no tracker.")
        return

    if TRACKER_DIR.exists():
        print(f"\nA pasta já existe: {TRACKER_DIR}")
        print("Remova a instância existente antes de configurá-la novamente.")
        return

    try:
        docker_ports = get_docker_ports_in_use()

        if not is_port_available(HOST_PORT, docker_ports):
            raise RuntimeError(
                f"A porta {HOST_PORT} já está em uso. "
                "Libere a porta antes de iniciar o tracker."
            )

        host_ip = detect_local_ip()

        print(f"\nIP detectado: {host_ip}")
        print(f"Porta externa: {HOST_PORT}")
        print(f"Porta interna: {CONTAINER_PORT}")
        print(f"Container: {CONTAINER_NAME}")

        TRACKER_DIR.mkdir(parents=True, exist_ok=False)

        try:
            copy_tracker(TRACKER_DIR)

            (TRACKER_DIR / "compose.yaml").write_text(
                generate_compose(host_ip),
                encoding="utf-8",
            )

            (TRACKER_DIR / "README.txt").write_text(
                f"""TRACKER

IP: {host_ip}
Porta externa: {HOST_PORT}
Porta interna: {CONTAINER_PORT}
Container: {CONTAINER_NAME}

Comandos:
  docker compose up -d
  docker compose ps
  docker compose logs -f
  docker compose restart
  docker compose down

Acesso:
  http://{host_ip}:{HOST_PORT}
  http://{host_ip}:{HOST_PORT}/healthCheck
""",
                encoding="utf-8",
            )

        except Exception:
            shutil.rmtree(TRACKER_DIR, ignore_errors=True)
            raise

        print(f"\nArquivos criados em: {TRACKER_DIR}")
        print("\nValidando Docker Compose...")

        if not run_command(
            ["docker", "compose", "config", "-q"],
            TRACKER_DIR,
        ):
            print("Configuração inválida. Verifique o compose.yaml.")
            return

        print("\nIniciando tracker...")

        if not run_command(
            ["docker", "compose", "up", "-d"],
            TRACKER_DIR,
        ):
            print("Falha ao iniciar o tracker.")
            return

        print("\nTracker iniciado com sucesso.")
        print(f"Container: {CONTAINER_NAME}")
        print(f"Endereço:  http://{host_ip}:{HOST_PORT}")
        print(f"Diretório: {TRACKER_DIR}")
        print(
            f"Logs:      cd '{TRACKER_DIR}' && docker compose logs -f"
        )
        print(
            f"Parar:     cd '{TRACKER_DIR}' && docker compose down"
        )

    except (OSError, RuntimeError) as error:
        print(f"\nErro: {error}")


if __name__ == "__main__":
    main()
