"""Take the four entry screenshots from the real game in headless Chromium.

Serves game/ on a local port, opens each ?shot= staging state at 1280x800,
and saves JPEGs under screenshots/ (each must stay under 256 KiB).
"""
import functools
import http.server
import json
import pathlib
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).parent
SHOTS = json.loads((ROOT / "shots.json").read_text())


def main() -> None:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT / "game"))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        for shot in SHOTS:
            page.goto(f"http://127.0.0.1:{port}/index.html{shot['query']}")
            page.wait_for_timeout(1100)
            page.screenshot(path=str(ROOT / "screenshots" / shot["name"]), type="jpeg", quality=82)
            print("shot", shot["name"])
        # Playability probe: start a real duel, select a card, play it to a dock.
        page.goto(f"http://127.0.0.1:{port}/index.html?seed=11")
        page.wait_for_timeout(600)
        page.click("#start-btn")
        page.wait_for_timeout(500)
        cards = page.query_selector_all("#player-hand .card")
        assert len(cards) == 5, f"expected 5 player cards, got {len(cards)}"
        keeper_cards = page.query_selector_all("#keeper-hand .card")
        assert len(keeper_cards) == 5, f"expected 5 keeper cards, got {len(keeper_cards)}"
        cards[0].click()
        page.wait_for_timeout(250)
        page.click(".dock[data-lane='1']")
        page.wait_for_timeout(1400)
        played = page.query_selector_all(".dock .slot .card")
        assert len(played) >= 1, "no card landed on a dock after clicking"
        print("playability probe ok, dock cards:", len(played))
        browser.close()
    server.shutdown()
    if errors:
        raise SystemExit(f"page errors: {errors}")
    for shot in SHOTS:
        size = (ROOT / "screenshots" / shot["name"]).stat().st_size
        print(shot["name"], size, "bytes")
        assert size <= 262144, f"{shot['name']} over 256 KiB"


if __name__ == "__main__":
    main()
