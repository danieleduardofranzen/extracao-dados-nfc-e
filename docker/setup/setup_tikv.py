#!/usr/bin/env python3

import re
import subprocess

from common import (
    PINGCAP_VERSION,
    ROOT_DIR,
    ask_ip,
    detect_local_ip,
    check_docker,
    run_compose,
    write_file,
)


TIKV_DIR = ROOT_DIR / "tikv"


def get_next_node_number() -> int:
    TIKV_DIR.mkdir(parents=True, exist_ok=True)

    numbers = []

    for directory in TIKV_DIR.iterdir():
        if not directory.is_dir():
            continue

        match = re.fullmatch(r"node-(\d+)", directory.name)

        if match and (directory / "compose.yaml").is_file():
            numbers.append(int(match.group(1)))

    return max(numbers, default=0) + 1


def get_node_ports(node_number: int) -> tuple[int, int]:
    tikv_port = 20160 + node_number - 1
    status_port = 20180 + node_number - 1

    while True:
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
            raise RuntimeError(
                "Não foi possível consultar as portas do Docker."
            )

        ports_in_use = {
            int(port)
            for port in re.findall(
                r"(?:0\.0\.0\.0|\[::\]|127\.0\.0\.1|[\d.]+):(\d+)->",
                result.stdout,
            )
        }

        if (
            tikv_port not in ports_in_use
            and status_port not in ports_in_use
        ):
            return tikv_port, status_port

        tikv_port += 1
        status_port += 1


def generate_compose(
    node_number: int,
    tikv_ip: str,
    master_ip: str,
    tikv_port: int,
    status_port: int,
) -> str:
    project_name = f"tikv-node-{node_number}"

    return f"""name: {project_name}

services:
  tikv:
    image: pingcap/tikv:{PINGCAP_VERSION}
    container_name: {project_name}
    restart: unless-stopped
    command:
      - --addr=0.0.0.0:20160
      - --advertise-addr={tikv_ip}:{tikv_port}
      - --status-addr=0.0.0.0:20180
      - --advertise-status-addr={tikv_ip}:{status_port}
      - --data-dir=/data/tikv
      - --pd={master_ip}:2379
    ports:
      - "{tikv_ip}:{tikv_port}:20160"
      - "{tikv_ip}:{status_port}:20180"
    volumes:
      - tikv_data:/data/tikv

volumes:
  tikv_data:
"""


def main() -> None:
    check_docker()

    master_ip = ask_ip("IP da máquina mestre que executa o PD")
    tikv_ip = detect_local_ip()

    print(f"\nIP desta máquina TiKV: {tikv_ip}")

    node_number = get_next_node_number()
    tikv_port, status_port = get_node_ports(node_number)

    directory = TIKV_DIR / f"node-{node_number}"
    container_name = f"tikv-node-{node_number}"

    compose = generate_compose(
        node_number,
        tikv_ip,
        master_ip,
        tikv_port,
        status_port,
    )

    write_file(directory / "compose.yaml", compose)

    write_file(
        directory / "README.txt",
        f"""NÓ TiKV {node_number}

Projeto Docker: {container_name}
IP deste nó: {tikv_ip}
PD mestre: {master_ip}:2379
Porta TiKV: {tikv_port}
Porta de status: {status_port}
Container: {container_name}

O nó precisa alcançar o PD mestre.
O mestre e os outros nós precisam alcançar este nó
pela porta TiKV {tikv_port}.

Comandos:
  docker compose up -d
  docker compose ps
  docker compose logs -f
  docker compose down
""",
    )

    print(f"\nNó criado: {container_name}")
    print(f"Projeto Docker: {container_name}")
    print(f"Diretório: {directory}")
    print(f"IP: {tikv_ip}")
    print(f"Porta TiKV: {tikv_port}")
    print(f"Porta de status: {status_port}")

    run_compose(directory)


if __name__ == "__main__":
    main()