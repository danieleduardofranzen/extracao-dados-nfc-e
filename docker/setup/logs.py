#!/usr/bin/env python3

import subprocess

from common import ROOT_DIR, check_docker


MASTER_DIR = ROOT_DIR / "master"
TIKV_DIR = ROOT_DIR / "tikv"
NGINX_DIR = ROOT_DIR / "nginx"
BACKEND_DIR = ROOT_DIR / "backend"
TRACKER_DIR = ROOT_DIR / "tracker"

COMPOSE_FILE = "compose.yaml"


def get_nodes(directory) -> list:
    if not directory.is_dir():
        return []

    return sorted(
        (
            node
            for node in directory.iterdir()
            if node.is_dir()
            and node.name.startswith("node-")
            and node.name.removeprefix("node-").isdigit()
            and (node / COMPOSE_FILE).is_file()
        ),
        key=lambda node: int(node.name.removeprefix("node-")),
    )


def select_node(nodes: list, label: str):
    if not nodes:
        print(f"Nenhum nó {label} encontrado.")
        return None

    print(f"\nNós {label}:")

    for index, node in enumerate(nodes, start=1):
        print(f"{index}. {node.name}")

    selected = input("Número do nó: ").strip()

    if not selected.isdigit() or not 1 <= int(selected) <= len(nodes):
        print("Seleção inválida.")
        return None

    return nodes[int(selected) - 1]


def show_logs(directory) -> None:
    if not (directory / COMPOSE_FILE).is_file():
        print(f"Compose não encontrado: {directory}")
        return

    print(f"\nAcompanhando logs: {directory.name}")
    print("Pressione Ctrl+C para encerrar.\n")

    try:
        subprocess.run(
            [
                "docker",
                "compose",
                "logs",
                "-f",
                "--tail=100",
                "--timestamps",
            ],
            cwd=directory,
            check=False,
        )
    except KeyboardInterrupt:
        print("\nAcompanhamento encerrado.")


def show_all_logs(directory) -> None:
    if not (directory / COMPOSE_FILE).is_file():
        print(f"Compose não encontrado: {directory}")
        return

    print(f"\n{'=' * 55}")
    print(f"Logs: {directory.name}")
    print(f"{'=' * 55}")

    subprocess.run(
        [
            "docker",
            "compose",
            "logs",
            "--tail=100",
            "--timestamps",
        ],
        cwd=directory,
        check=False,
    )


def main() -> None:
    check_docker()

    tikv_nodes = get_nodes(TIKV_DIR)
    backend_nodes = get_nodes(BACKEND_DIR)

    print("\nServiços disponíveis (LOGS)")
    print("1. Todos")
    print("2. Mestre (TiDB + PD)")
    print("3. Um nó TiKV")
    print("4. Todos os nós TiKV")
    print("5. Load Balancer (Nginx)")
    print("6. Um nó Backend")
    print("7. Todos os nós Backend")
    print("8. Monitoramento")
    
    choice = input("\nEscolha: ").strip()

    if choice == "1":
        targets = [
            MASTER_DIR,
            *tikv_nodes,
            NGINX_DIR,
            *backend_nodes,
            TRACKER_DIR,
        ]

    elif choice == "2":
        targets = [MASTER_DIR]

    elif choice == "3":
        node = select_node(tikv_nodes, "TiKV")

        if node is None:
            return

        targets = [node]

    elif choice == "4":
        targets = tikv_nodes

    elif choice == "5":
        targets = [NGINX_DIR]

    elif choice == "6":
        node = select_node(backend_nodes, "Backend")

        if node is None:
            return

        targets = [node]

    elif choice == "7":
        targets = backend_nodes
        
    elif choice == "8":
        targets = [TRACKER_DIR]

    else:
        print("Opção inválida.")
        return

    targets = [
        directory
        for directory in targets
        if directory.is_dir() and (directory / COMPOSE_FILE).is_file()
    ]

    if not targets:
        print("Nenhuma instalação encontrada.")
        return

    if len(targets) == 1:
        show_logs(targets[0])
        return

    for directory in targets:
        show_all_logs(directory)


if __name__ == "__main__":
    main()