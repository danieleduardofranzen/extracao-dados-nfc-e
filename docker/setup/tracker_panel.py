#!/usr/bin/env python3

import webbrowser

from common import ask_ip, detect_local_ip


def main() -> None:
    tracker_ip = ask_ip(
        "IP da máquina de monitoramento",
        detect_local_ip(),
    )

    url = f"http://{tracker_ip}:2222/status"

    print(f"\nAbrindo Monitoramento: {url}")
    webbrowser.open(url)

if __name__ == "__main__":
    main()