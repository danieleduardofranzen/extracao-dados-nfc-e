
#!/usr/bin/env python3

from __future__ import annotations

import ipaddress
import shutil
import socket
import subprocess
import sys
from pathlib import Path

PINGCAP_VERSION = "v7.5.1"
ROOT_DIR = Path(__file__).resolve().parent / "docker"


def check_docker() -> None:
    if not shutil.which("docker"):
        sys.exit("Erro: Docker não encontrado.")

    result = subprocess.run(
        ["docker", "compose", "version"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )

    if result.returncode != 0:
        sys.exit("Erro: Docker Compose não encontrado.")


def detect_local_ip() -> str | None:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("192.0.2.1", 80))
            ip = sock.getsockname()[0]

        address = ipaddress.ip_address(ip)

        if address.version == 4 and not address.is_loopback:
            return str(address)
    except OSError:
        pass

    return None


def ask_ip(question: str, default: str | None = None) -> str:
    while True:
        suffix = f" [{default}]" if default else ""
        value = input(f"{question}{suffix}: ").strip()

        if not value and default:
            value = default

        if value.lower() in {"x", "local", "localhost", "mesma"}:
            detected = detect_local_ip()

            if detected:
                print(f"IP detectado: {detected}")
                return detected

            print("Não foi possível detectar o IP.")
            continue

        try:
            address = ipaddress.ip_address(value)

            if address.version != 4:
                raise ValueError

            if address.is_loopback or address.is_unspecified:
                raise ValueError

            return str(address)

        except ValueError:
            print("Informe um IPv4 válido e acessível pela rede.")


def ask_yes_no(question: str, default: bool = True) -> bool:
    hint = "S/n" if default else "s/N"

    while True:
        answer = input(f"{question} [{hint}]: ").strip().lower()

        if not answer:
            return default

        if answer in {"s", "sim", "y", "yes"}:
            return True

        if answer in {"n", "nao", "não", "no"}:
            return False

        print("Responda com s ou n.")


def write_file(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content.strip() + "\n", encoding="utf-8")
    print(f"Gerado: {path}")


def run_compose(directory: Path) -> None:
    if not ask_yes_no("Deseja executar docker compose up -d agora?", True):
        print(f"Para iniciar depois: cd '{directory}' && docker compose up -d")
        return

    result = subprocess.run(
        ["docker", "compose", "up", "-d"],
        cwd=directory,
        check=False,
    )

    if result.returncode != 0:
        print(f"Falha ao iniciar. Consulte os logs em {directory}.")
        return

    print(f"Serviços iniciados: {directory}")
