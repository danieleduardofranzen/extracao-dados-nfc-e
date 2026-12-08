#!/usr/bin/env python3

import ipaddress
import re
import shutil
import socket
import subprocess
from pathlib import Path

from common import ROOT_DIR, check_docker, detect_local_ip


SCRIPT_DIR = Path(__file__).resolve().parent.parent
BACKEND_SOURCE_DIR = SCRIPT_DIR.parent / "backend"
BACKEND_DIR = ROOT_DIR / "backend"

DEFAULT_PORT = 3000
CONTAINER_PORT = 3000


def get_next_node_number() -> int:
    BACKEND_DIR.mkdir(parents=True, exist_ok=True)

    numbers = []

    for directory in BACKEND_DIR.iterdir():
        if not directory.is_dir():
            continue

        match = re.fullmatch(r"node-(\d+)", directory.name)

        if match and (directory / "compose.yaml").is_file():
            numbers.append(int(match.group(1)))

    return max(numbers, default=0) + 1


def get_docker_ports_in_use() -> set[int]:
    result = subprocess.run(
        [
            "docker",
            "ps",
            "-a",
            "--format",
            "{{.Ports}}",
        ],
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


def get_available_port(start_port: int = DEFAULT_PORT) -> int:
    docker_ports = get_docker_ports_in_use()
    port = start_port

    while port <= 65535:
        if is_port_available(port, docker_ports):
            return port

        port += 1

    raise RuntimeError("Nenhuma porta disponível foi encontrada.")


def ask_db_host(local_ip: str) -> str:
    while True:
        value = input(
            "\nIP do servidor do banco de dados "
            f"(x para usar {local_ip}): "
        ).strip()

        if value.lower() == "x":
            return local_ip

        try:
            return str(ipaddress.ip_address(value))
        except ValueError:
            print("IP inválido. Informe um endereço IP ou digite x.")


def copy_backend(destination: Path) -> None:
    if not BACKEND_SOURCE_DIR.is_dir():
        raise FileNotFoundError(
            f"Pasta do backend não encontrada: {BACKEND_SOURCE_DIR}"
        )

    source = BACKEND_SOURCE_DIR.resolve()
    target = BACKEND_DIR.resolve()

    if source == target or target in source.parents:
        raise RuntimeError(
            "A pasta de destino não pode estar dentro do código-fonte original."
        )

    shutil.copytree(
        BACKEND_SOURCE_DIR,
        destination / "app",
        ignore=shutil.ignore_patterns(
            "node_modules",
            ".git",
            ".DS_Store",
        ),
    )


def update_db_host_env(app_directory: Path, db_host: str) -> None:
    env_file = app_directory / ".env"

    if not env_file.is_file():
        raise FileNotFoundError(
            f"Arquivo .env não encontrado: {env_file}"
        )

    content = env_file.read_text(encoding="utf-8")

    pattern = re.compile(r"(?m)^([ \t]*DB_HOST[ \t]*=[ \t]*).*$")
    content, replacements = pattern.subn(
        lambda match: f"{match.group(1)}{db_host}",
        content,
    )

    if replacements != 1:
        raise RuntimeError(
            f"Era esperado exatamente um DB_HOST no arquivo {env_file}; "
            f"foram encontrados {replacements}."
        )

    env_file.write_text(content, encoding="utf-8")


def generate_compose(
    node_number: int,
    host_ip: str,
    host_port: int,
) -> str:
    name = f"backend-node-{node_number}"

    return f"""name: {name}

services:
  backend:
    image: node:20-alpine
    container_name: {name}
    working_dir: /app
    environment:
      PORT: "{CONTAINER_PORT}"
    volumes:
      - ./app:/app
    command: sh -c "npm install && npm start"
    ports:
      - "{host_ip}:{host_port}:{CONTAINER_PORT}"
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

    print("=== Configuração das instâncias Node.js ===")
    print(f"Código-fonte: {BACKEND_SOURCE_DIR}")
    print(f"Diretório das instâncias: {BACKEND_DIR}")

    if not BACKEND_SOURCE_DIR.is_dir():
        print(f"\nPasta não encontrada: {BACKEND_SOURCE_DIR}")
        print("Coloque o backend na pasta esperada pelo setup.")
        return

    if not (BACKEND_SOURCE_DIR / "package.json").is_file():
        print("\nArquivo package.json não encontrado no backend.")
        return

    if not (BACKEND_SOURCE_DIR / ".env").is_file():
        print("\nArquivo .env não encontrado no backend original.")
        return

    try:
        node_number = get_next_node_number()
        host_ip = detect_local_ip()
        db_host = ask_db_host(host_ip)
        host_port = get_available_port()

        directory = BACKEND_DIR / f"node-{node_number}"
        app_directory = directory / "app"
        container_name = f"backend-node-{node_number}"

        print(f"\nInstância: node-{node_number}")
        print(f"IP detectado: {host_ip}")
        print(f"IP do banco: {db_host}")
        print(f"Porta externa: {host_port}")
        print(f"Porta interna: {CONTAINER_PORT}")
        print(f"Container: {container_name}")

        directory.mkdir(parents=True, exist_ok=False)

        try:
            copy_backend(directory)
            update_db_host_env(app_directory, db_host)

            (directory / "compose.yaml").write_text(
                generate_compose(
                    node_number,
                    host_ip,
                    host_port,
                ),
                encoding="utf-8",
            )

            (directory / "README.txt").write_text(
                f"""INSTÂNCIA BACKEND {node_number}

IP: {host_ip}
IP do banco de dados: {db_host}
Porta externa: {host_port}
Porta interna: {CONTAINER_PORT}
Container: {container_name}

Comandos:
  docker compose up -d
  docker compose ps
  docker compose logs -f
  docker compose restart
  docker compose down

Acesso:
  http://{host_ip}:{host_port}
""",
                encoding="utf-8",
            )

        except Exception:
            shutil.rmtree(directory, ignore_errors=True)
            raise

        print(f"\nArquivos criados em: {directory}")
        print("DB_HOST atualizado no .env da instância.")
        print("\nValidando Docker Compose...")

        if not run_command(
            ["docker", "compose", "config", "-q"],
            directory,
        ):
            print("Configuração inválida. Verifique o compose.yaml.")
            return

        print("\nIniciando instância...")

        if not run_command(
            ["docker", "compose", "up", "-d"],
            directory,
        ):
            print("Falha ao iniciar a instância.")
            return

        print("\nInstância iniciada com sucesso.")
        print(f"Container: {container_name}")
        print(f"Backend:   http://{host_ip}:{host_port}")
        print(f"Banco:     {db_host}")
        print(f"Diretório: {directory}")
        print(f"Logs:      cd '{directory}' && docker compose logs -f")
        print(f"Parar:     cd '{directory}' && docker compose down")

    except (OSError, RuntimeError) as error:
        print(f"\nErro: {error}")


if __name__ == "__main__":
    main()