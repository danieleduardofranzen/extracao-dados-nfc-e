#!/usr/bin/env python3

import webbrowser

def main() -> None:
    url = f"http://127.0.0.1/plataforma_digital/frontend/pages/home/index.html"

    print(f"\nAbrindo Plataforma digital: {url}")
    webbrowser.open(url)

if __name__ == "__main__":
    main()