#!/usr/bin/env python3

import os
import re
import subprocess
import sys
from pathlib import Path

from common import ROOT_DIR, ask_ip, detect_local_ip, check_docker


SCRIPT_DIR = Path(__file__).resolve().parent
MYSQL_IMAGE = "mysql:8"


def get_init_file() -> Path:
    candidates = [
        SCRIPT_DIR / "init.sql",
        ROOT_DIR / "master" / "init.sql",
    ]

    for path in candidates:
        if path.is_file():
            return path

    sys.exit("Arquivo init.sql não encontrado.")


def get_database(content: str) -> str:
    pattern = (
        r"CREATE\s+DATABASE\s+"
        r"(?:IF\s+NOT\s+EXISTS\s+)?"
        r"[`']?([a-zA-Z0-9_$-]+)[`']?"
    )

    match = re.search(pattern, content, re.IGNORECASE)

    if not match:
        sys.exit("Nenhum banco de dados encontrado no init.sql.")

    return match.group(1)


def get_credentials(content: str) -> dict[str, str]:
    patterns = {
        "root": (
            r"ALTER\s+USER\s+'root'@'[^']+'\s+"
            r"IDENTIFIED\s+BY\s+'((?:[^']|'')*)'"
        ),
        "app_nfce": (
            r"CREATE\s+USER\s+IF\s+NOT\s+EXISTS\s+'app_nfce'@'[^']+'\s+"
            r"IDENTIFIED\s+BY\s+'((?:[^']|'')*)'"
        ),
    }

    credentials = {}

    for username, pattern in patterns.items():
        match = re.search(pattern, content, re.IGNORECASE)

        if match:
            credentials[username] = match.group(1).replace("''", "'")

    return credentials


def select_sql_file() -> Path | None:
    script = '''
    tell application "System Events"
        activate
        set selectedFile to choose file with prompt "Selecione o arquivo SQL" of type {"sql"}
        return POSIX path of selectedFile
    end tell
    '''

    try:
        result = subprocess.run(
            ["osascript", "-e", script],
            capture_output=True,
            text=True,
            check=False,
        )

        if result.returncode != 0:
            if "User canceled" in result.stderr:
                print("Seleção cancelada.")
            else:
                print(
                    "Erro ao selecionar arquivo: "
                    f"{result.stderr.strip()}"
                )

            return None

        path = Path(result.stdout.strip())

        if not path.is_file() or path.suffix.lower() != ".sql":
            print("Selecione um arquivo .sql válido.")
            return None

        return path

    except OSError as error:
        print(f"Erro ao abrir o seletor de arquivos: {error}")
        return None


def get_sql_file() -> Path | None:
    if len(sys.argv) > 2:
        sys.exit("Uso: execute_sql.py [caminho/arquivo.sql]")

    if len(sys.argv) == 2:
        sql_file = Path(sys.argv[1]).expanduser()

        if not sql_file.is_absolute():
            sql_file = Path.cwd() / sql_file

        sql_file = sql_file.resolve()

        if not sql_file.is_file():
            sys.exit(f"Arquivo SQL não encontrado: {sql_file}")

        if sql_file.suffix.lower() != ".sql":
            sys.exit("O arquivo informado deve ter a extensão .sql.")

        return sql_file

    return select_sql_file()


def main() -> None:
    check_docker()

    init_file = get_init_file()
    content = init_file.read_text(encoding="utf-8")

    database = get_database(content)
    credentials = get_credentials(content)

    if not credentials:
        sys.exit("Nenhuma credencial compatível encontrada no init.sql.")

    master_ip = ask_ip(
        "IP da máquina mestre que executa o TiDB",
        detect_local_ip(),
    )

    usernames = list(credentials)

    print("\nUsuários disponíveis:")

    for index, username in enumerate(usernames, start=1):
        print(f"{index}. {username}")

    choice = input("Escolha o usuário [1]: ").strip() or "1"

    if not choice.isdigit() or not 1 <= int(choice) <= len(usernames):
        sys.exit("Opção inválida.")

    username = usernames[int(choice) - 1]

    sql_file = get_sql_file()

    if sql_file is None:
        print("Nenhum arquivo SQL selecionado.")
        return

    print("\nExecução SQL")
    print(f"Servidor: {master_ip}:4000")
    print(f"Banco: {database}")
    print(f"Usuário: {username}")
    print(f"Arquivo: {sql_file}")
    print(f"Tamanho: {sql_file.stat().st_size:,} bytes")
    print("\nOs comandos podem criar, alterar ou excluir dados.")

    if input("Digite EXECUTAR para confirmar: ").strip() != "EXECUTAR":
        print("Execução cancelada.")
        return

    env = os.environ.copy()
    env["MYSQL_PWD"] = credentials[username]

    command = [
        "docker",
        "run",
        "--rm",
        "-i",
        "-e",
        "MYSQL_PWD",
        MYSQL_IMAGE,
        "mysql",
        "--default-character-set=utf8mb4",
        "-h",
        master_ip,
        "-P",
        "4000",
        "-u",
        username,
        database,
    ]

    print("\nExecutando comandos SQL...\n")

    try:
        with sql_file.open("rb") as sql:
            result = subprocess.run(
                command,
                stdin=sql,
                env=env,
                check=False,
            )

        if result.returncode == 0:
            print("\nComandos SQL executados com sucesso.")
        else:
            print(
                "\nA execução terminou com erro. "
                f"Código de saída: {result.returncode}"
            )

    except OSError as error:
        print(f"Erro ao executar os comandos SQL: {error}")


if __name__ == "__main__":
    main()