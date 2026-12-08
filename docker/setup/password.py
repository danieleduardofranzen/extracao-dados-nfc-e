#!/usr/bin/env python3

from pathlib import Path
import re


def main() -> None:
    init_file = Path(__file__).resolve().parent / "docker" / "master" / "init.sql"

    if not init_file.is_file():
        init_file = Path(__file__).resolve().parent / "init.sql"

    if not init_file.is_file():
        print(f"Arquivo init.sql não encontrado: {init_file}")
        return

    content = init_file.read_text(encoding="utf-8")

    credentials = {
        "root": r"ALTER\s+USER\s+'root'@'[^']+'\s+IDENTIFIED\s+BY\s+'([^']+)'",
        "app_nfce": r"CREATE\s+USER\s+IF\s+NOT\s+EXISTS\s+'app_nfce'@'[^']+'\s+IDENTIFIED\s+BY\s+'([^']+)'",
    }

    print("\nSenhas configuradas no init.sql")
    print("-" * 35)

    for username, pattern in credentials.items():
        match = re.search(pattern, content, re.IGNORECASE)

        if match:
            password = match.group(1)
            print(f"Usuário: {username}")
            print(f"Senha: {password}\n")
        else:
            print(f"Senha do usuário {username} não encontrada.\n")


if __name__ == "__main__":
    main()