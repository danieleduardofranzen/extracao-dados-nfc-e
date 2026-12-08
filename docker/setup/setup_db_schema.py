#!/usr/bin/env python3

import subprocess
import sys
from pathlib import Path


SETUP_DIR = Path(__file__).resolve().parent
BASE_DIR = SETUP_DIR.parent
SQL_FILE = BASE_DIR.parent / "db" / "nfce.sql"
EXECUTOR_FILE = SETUP_DIR / "execute_sql.py"


def main() -> None:
    if not EXECUTOR_FILE.is_file():
        print(f"Executor SQL não encontrado: {EXECUTOR_FILE}")
        return

    if not SQL_FILE.is_file():
        print(f"Arquivo SQL não encontrado: {SQL_FILE}")
        return

    print("=== Configuração do banco de dados ===")
    print(f"Arquivo SQL: {SQL_FILE}")
    print()

    try:
        result = subprocess.run(
            [
                sys.executable,
                str(EXECUTOR_FILE),
                str(SQL_FILE),
            ],
            cwd=BASE_DIR,
            check=False,
        )

        if result.returncode != 0:
            print(
                "\nA configuração do banco terminou com erro. "
                f"Código de saída: {result.returncode}"
            )

    except OSError as error:
        print(f"Erro ao executar a configuração do banco: {error}")


if __name__ == "__main__":
    main()