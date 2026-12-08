#!/usr/bin/env python3

import subprocess
import sys
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent
SETUP_DIR = BASE_DIR / "docker" / "setup"

OPTIONS = [
    ("Configurar mestre (PD + TiDB + Adminer)", "setup_master.py"),
    ("Configurar nó TiKV", "setup_tikv.py"),
    ("Configurar esquema do banco", "setup_db_schema.py"),
    ("Configurar load balance", "setup_nginx.py"),
    ("Configurar backend", "setup_backend.py"),
    ("Configurar monitoramento", "setup_tracker.py"),

	("Abrir painel de monitoramento", "tracker_panel.py"),
	("Abrir plataforma digital", "digital_platform.py"),
    ("Executar monitoramento do sistema", "healthcheck.py"),
    
    ("Excluir containers e volumes", "delete.py"),
    ("Iniciar serviços", "start.py"),
    ("Parar serviços", "stop.py"),
    
    ("Consultar status", "status.py"),
    ("Consultar logs", "logs.py"),
     
    ("Abrir painel Adminer", "adminer.py"),
    ("Consultar senhas do banco", "password.py"),
    ("Executar arquivo SQL (CRIAR TABELA / POPULAR BANCO / ETC.)", "execute_sql.py"),
]


def main() -> None:
    while True:
        print("\n" + "=" * 55)
        print("Setup TiDB distribuído")
        print("=" * 55)

        for index, (description, _) in enumerate(OPTIONS, start=1):
            print(f"{index}. {description}")

        print("0. Sair")

        choice = input("\nEscolha: ").strip()

        if choice == "0":
            return

        if not choice.isdigit():
            print("Opção inválida.")
            continue

        index = int(choice) - 1

        if not 0 <= index < len(OPTIONS):
            print("Opção inválida.")
            continue

        _, filename = OPTIONS[index]
        script = SETUP_DIR / filename

        if not script.is_file():
            print(f"Arquivo não encontrado: {script}")
            continue

        subprocess.run(
            [sys.executable, str(script)],
            cwd=BASE_DIR,
            check=False,
        )


if __name__ == "__main__":
    main()