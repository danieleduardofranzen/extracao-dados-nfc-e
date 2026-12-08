#!/usr/bin/env python3

import ipaddress
import shutil
import subprocess
from pathlib import Path

from common import ROOT_DIR, check_docker, detect_local_ip


SCRIPT_DIR = Path(__file__).resolve().parent.parent.parent
NGINX_DIR = ROOT_DIR / "nginx"
PLATAFORMA_DIR = SCRIPT_DIR / "plataforma_digital"
DEFAULT_PORT = 3000


def ask_backend() -> tuple[str, int]:
    while True:
        ip_input = input(
            "\nIP do backend [X = IP desta máquina]: "
        ).strip()

        if not ip_input or ip_input.lower() == "x":
            ip = detect_local_ip()
            print(f"IP detectado: {ip}")
        else:
            try:
                ip = str(ipaddress.IPv4Address(ip_input))
            except ipaddress.AddressValueError:
                print("Informe um endereço IPv4 válido.")
                continue

        port_input = input(
            f"Porta [{DEFAULT_PORT}] (X = padrão): "
        ).strip()

        if not port_input or port_input.lower() == "x":
            port = DEFAULT_PORT
        else:
            try:
                port = int(port_input)

                if not 1 <= port <= 65535:
                    raise ValueError
            except ValueError:
                print("Informe uma porta entre 1 e 65535.")
                continue

        return ip, port


def configure_backends() -> list[tuple[str, int]]:
    backends = []

    print("\n=== Configuração dos backends ===")
    print("Use X no IP para detectar o IP desta máquina.")
    print("Use X na porta para utilizar a porta padrão.")
    print("Informe S para adicionar outro backend.\n")

    while True:
        backend = ask_backend()

        if backend in backends:
            print("Esse backend já foi adicionado.")
        else:
            backends.append(backend)
            print(f"Backend adicionado: {backend[0]}:{backend[1]}")

        continuar = input(
            "\nAdicionar outro backend? [S/n]: "
        ).strip().lower()

        if continuar == "n":
            break

    return backends


def ask_rate_limit() -> int:
    while True:
        value = input(
            "\nLimite de requisições por segundo por IP [0 = desativado]: "
        ).strip()

        try:
            limit = int(value or "0")

            if limit < 0:
                raise ValueError

            return limit
        except ValueError:
            print("Informe um número inteiro maior ou igual a zero.")


def copy_plataforma_digital() -> None:
    if not PLATAFORMA_DIR.is_dir():
        raise FileNotFoundError(
            f"Pasta não encontrada: {PLATAFORMA_DIR}"
        )

    destination = NGINX_DIR / "plataforma_digital"

    if destination.exists():
        shutil.rmtree(destination)

    shutil.copytree(
        PLATAFORMA_DIR,
        destination,
    )

    print(f"Pasta copiada para: {destination}")


def generate_nginx_config(
    backends: list[tuple[str, int]],
    rate_limit: int,
) -> str:
    servers = "\n".join(
        f"        server {ip}:{port} "
        "max_fails=1 fail_timeout=5s;"
        for ip, port in backends
    )

    rate_limit_zone = ""
    rate_limit_location = ""

    if rate_limit > 0:
        rate_limit_zone = f"""
    limit_req_zone $binary_remote_addr
        zone=backend_limit:10m
        rate={rate_limit}r/s;
"""

        rate_limit_location = """
            limit_req zone=backend_limit;
            limit_req_status 429;
"""

    return f"""worker_processes auto;
worker_rlimit_nofile 200000;

events {{
    worker_connections 65535;
    use epoll;
    multi_accept on;
}}

http {{
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
{rate_limit_zone}
    upstream backend {{
{servers}
        keepalive 64;
    }}

    server {{
        listen 80;

        error_page 429 = @json_429;
        error_page 502 = @json_502;
        error_page 503 = @json_503;
        error_page 504 = @json_504;

        location @json_429 {{
            default_type application/json;
            return 429 '{{"error":"rate_limit_exceeded","message":"Limite de requisicoes excedido."}}';
        }}

        location @json_502 {{
            default_type application/json;
            return 502 '{{"error":"bad_gateway","message":"Resposta invalida do backend."}}';
        }}

        location @json_503 {{
            default_type application/json;
            return 503 '{{"error":"service_unavailable","message":"Servico temporariamente indisponivel."}}';
        }}

        location @json_504 {{
            default_type application/json;
            return 504 '{{"error":"gateway_timeout","message":"Tempo limite de resposta do backend excedido."}}';
        }}

        location = /plataforma_digital {{
            return 301 /plataforma_digital/;
        }}

        location ^~ /plataforma_digital/ {{
            alias /usr/share/nginx/html/plataforma_digital/;
            index index.html;
        }}

        location / {{
{rate_limit_location}
            proxy_pass http://backend;
            proxy_http_version 1.1;
            proxy_set_header Connection "";

            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;

            proxy_connect_timeout 2s;
            proxy_send_timeout 30s;
            proxy_read_timeout 30s;

            proxy_next_upstream error timeout http_502 http_503 http_504;
        }}
    }}
}}
"""


def generate_compose() -> str:
    return """services:
  nginx:
    image: nginx:alpine
    container_name: nginx-lb
    ports:
      - "80:80"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./plataforma_digital:/usr/share/nginx/html/plataforma_digital:ro
    restart: unless-stopped
"""


def run_command(command: list[str]) -> bool:
    result = subprocess.run(
        command,
        cwd=NGINX_DIR,
        check=False,
    )

    return result.returncode == 0


def main() -> None:
    check_docker()

    print("=== Configuração do Nginx Load Balancer ===")
    print("Algoritmo: Round Robin")
    print(f"Pasta do programa: {SCRIPT_DIR}")
    print(f"Pasta da plataforma: {PLATAFORMA_DIR}")

    if not PLATAFORMA_DIR.is_dir():
        print(f"\nPasta obrigatória não encontrada: {PLATAFORMA_DIR}")
        print("Coloque plataforma_digital ao lado deste arquivo Python.")
        return

    backends = configure_backends()

    if not backends:
        print("Nenhum backend configurado.")
        return

    rate_limit = ask_rate_limit()

    NGINX_DIR.mkdir(parents=True, exist_ok=True)

    try:
        copy_plataforma_digital()
    except OSError as error:
        print(f"Falha ao copiar plataforma_digital: {error}")
        return

    (NGINX_DIR / "nginx.conf").write_text(
        generate_nginx_config(backends, rate_limit),
        encoding="utf-8",
    )

    (NGINX_DIR / "compose.yaml").write_text(
        generate_compose(),
        encoding="utf-8",
    )

    print("\nBackends configurados:")

    for ip, port in backends:
        print(f"  - {ip}:{port}")

    if rate_limit == 0:
        print("\nRate limit: desativado")
    else:
        print(
            f"\nRate limit: {rate_limit} requisições/segundo por IP"
        )
        print("Excesso: HTTP 429 em JSON")

    print("Erros 429, 502, 503 e 504: respostas JSON")
    print(f"\nArquivos gerados em: {NGINX_DIR}")

    print("\nValidando configuração do Nginx...")

    if not run_command([
        "docker", "compose", "run", "--rm", "--no-deps",
        "nginx", "nginx", "-t",
    ]):
        print("Configuração inválida. Verifique o nginx.conf.")
        return

    print("\nIniciando load balancer...")

    if not run_command([
        "docker", "compose", "up", "-d", "--force-recreate",
    ]):
        print("Falha ao iniciar o Nginx.")
        return

    print("\nLoad balancer iniciado com sucesso.")
    print("Container:  nginx-lb")
    print("Acesso:     http://IP_DO_SERVIDOR")
    print("Plataforma: http://IP_DO_SERVIDOR/plataforma_digital/")
    print("Status:     docker compose ps")
    print("Logs:       docker compose logs -f nginx")
    print("Parar:      docker compose down")


if __name__ == "__main__":
    main()