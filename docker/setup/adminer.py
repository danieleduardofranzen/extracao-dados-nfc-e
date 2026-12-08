#!/usr/bin/env python3

import urllib.parse
import webbrowser

from common import ask_ip, detect_local_ip


def main() -> None:
    master_ip = ask_ip(
        "IP da máquina mestre",
        detect_local_ip(),
    )

    params = urllib.parse.urlencode({
        "server": f"{master_ip}:4000",
        "username": "app_nfce",
        "db": "app_nfce",
    })

    url = f"http://{master_ip}:4005/?{params}"

    print(f"\nAbrindo Adminer: {url}")
    webbrowser.open(url)


if __name__ == "__main__":
    main()