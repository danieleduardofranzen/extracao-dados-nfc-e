
#!/usr/bin/env python3

import json
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from common import (
    PINGCAP_VERSION,
    ROOT_DIR,
    ask_ip,
    ask_yes_no,
    detect_local_ip,
    check_docker,
    write_file,
)


def ask_replica_count() -> int:
    while True:
        value = input("Número de réplicas [3]: ").strip()

        if not value:
            return 3

        if value.isdigit() and 1 <= int(value) <= 9:
            return int(value)

        print("Informe um número inteiro entre 1 e 9.")


def configure_replicas(master_ip: str, replica_count: int) -> bool:
    url = f"http://{master_ip}:2379/pd/api/v1/config"

    print("\nAguardando o PD ficar disponível...")

    for attempt in range(30):
        try:
            request = urllib.request.Request(url, method="GET")

            with urllib.request.urlopen(request, timeout=3) as response:
                if response.status == 200:
                    break

        except (OSError, urllib.error.URLError):
            pass

        if attempt == 29:
            print("Não foi possível conectar à API do PD.")
            print(f"Verifique: {url}")
            return False

        time.sleep(2)

    payload = json.dumps({
        "replication": {
            "max-replicas": replica_count,
        },
    }).encode("utf-8")

    request = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            if response.status not in (200, 201, 202, 204):
                print(f"Falha ao configurar réplicas: HTTP {response.status}")
                return False

        print(f"Número máximo de réplicas configurado: {replica_count}")
        return True

    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        print(f"Falha ao configurar réplicas: HTTP {error.code}")
        if detail:
            print(detail)
        return False

    except (OSError, urllib.error.URLError) as error:
        print(f"Erro ao configurar réplicas: {error}")
        return False


def main() -> None:
    check_docker()

    script_dir = Path(__file__).resolve().parent
    init_source = script_dir / "init.sql"

    if not init_source.is_file():
        sys.exit(f"Arquivo init.sql não encontrado: {init_source}")

    master_ip = ask_ip(
        "IP da máquina mestre (X usa o IP local)",
        detect_local_ip(),
    )

    replica_count = ask_replica_count()

    directory = ROOT_DIR / "master"

    compose = f"""
services:
  pd:
    image: pingcap/pd:{PINGCAP_VERSION}
    container_name: pd
    restart: unless-stopped
    command:
      - --name=pd
      - --data-dir=/data/pd
      - --client-urls=http://0.0.0.0:2379
      - --advertise-client-urls=http://{master_ip}:2379
      - --peer-urls=http://0.0.0.0:2380
      - --advertise-peer-urls=http://{master_ip}:2380
      - --initial-cluster=pd=http://{master_ip}:2380
    ports:
      - "{master_ip}:2379:2379"
      - "{master_ip}:2380:2380"
    volumes:
      - pd_data:/data/pd

  tidb:
    image: pingcap/tidb:{PINGCAP_VERSION}
    container_name: tidb-1
    restart: unless-stopped
    command:
      - --store=tikv
      - --path={master_ip}:2379
      - --initialize-sql-file=/init.sql
    depends_on:
      - pd
    volumes:
      - ./init.sql:/init.sql:ro
    ports:
      - "{master_ip}:4000:4000"

  adminer:
    image: adminer
    container_name: adminer
    restart: unless-stopped
    environment:
      ADMINER_DEFAULT_SERVER: tidb
    depends_on:
      - tidb
    ports:
      - "{master_ip}:4005:8080"

volumes:
  pd_data:
"""

    write_file(directory / "compose.yaml", compose)
    shutil.copy2(init_source, directory / "init.sql")

    write_file(
        directory / "README.txt",
        f"""
MESTRE: PD + TiDB + Adminer

IP mestre: {master_ip}
SQL: {master_ip}:4000
Adminer: http://{master_ip}:4005
PD: {master_ip}:2379
Número máximo de réplicas solicitado: {replica_count}

Adminer:
  Sistema: MySQL
  Servidor: tidb
  Credenciais: conforme init.sql

Comandos:
  docker compose up -d
  docker compose ps
  docker compose logs -f
  docker compose down
""",
    )

    if not ask_yes_no("Deseja iniciar os serviços agora?", True):
        print(f"Configuração salva em: {directory}")
        print("Inicie os serviços e configure as réplicas depois.")
        return

    result = subprocess.run(
        ["docker", "compose", "up", "-d"],
        cwd=directory,
        check=False,
    )

    if result.returncode != 0:
        print("Falha ao iniciar os serviços. Consulte os logs.")
        return

    configure_replicas(master_ip, replica_count)


if __name__ == "__main__":
    main()
