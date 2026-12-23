"""Run with a Python that has playwright, against a disposable local instance."""

import json
import os
import shutil
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

url = os.environ["TEST_URL"]
assert url == "http://127.0.0.1:3152" and os.environ["GM_DB"].endswith("test.sqlite")
with sync_playwright() as w:
    br = w.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    page = br.new_page(viewport={"width": 1370, "height": 900})
    errors = []
    external = []

    def local(route):
        if not route.request.url.startswith((url, "data:", "blob:")):
            external.append(route.request.url)
            route.abort()
        else:
            route.continue_()

    page.route("**/*", local)
    page.on("pageerror", lambda x: errors.append(str(x)))
    page.on(
        "console",
        lambda msg: (
            print(msg.type, msg.text[:160])
            if msg.type in ("error", "warning")
            else None
        ),
    )
    page.set_default_timeout(12500)

    def click(s):
        page.get_by_role("button", name=s, exact=True).first.click()

    def see(s):
        page.get_by_text(s, exact=False).first.wait_for()

    def nav(s):
        page.locator("aside").get_by_role("button", name=s, exact=True).click()

    def move(m):
        el = page.locator("cg-board").first
        el.scroll_into_view_if_needed()
        page.wait_for_timeout(260)
        r = el.bounding_box()
        for f, n in (m[:2], m[2:4]):
            page.mouse.click(
                r["x"] + ("abcdefgh".index(f) + 0.5) * r["width"] / 8,
                r["y"] + (8.5 - int(n)) * r["height"] / 8,
            )
            page.wait_for_timeout(100)

    try:
        page.goto(url)
        see("Ready to train?")
        click("Start training")
        see("Play e4")
        for m in ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "c2c3", "g8f6"]:
            move(m)
        see("Line complete")
        click("Save for White")
        nav("Opening Repertoire")
        see("2 lines")
        print("opening pass", flush=True)
        nav("Strategy Academy")
        page.get_by_text("Piece movement", exact=True).first.click()
        move("g1f3")
        see("Objective reached")
        nav("Dashboard")
        click("Solve puzzle")
        click("Hint")
        see("Look for a")
        click("Reveal solution")
        see("Next puzzle")
        print("practice pass", flush=True)
        nav("Play AI")
        click("Start game")
        move("e2e4")
        see("Your move")
        expect(page.locator(".moves button")).to_have_count(2)
        click("Undo")
        expect(page.locator(".moves button")).to_have_count(0)
        move("d2d4")
        expect(page.locator(".moves button")).to_have_count(2)
        page.wait_for_timeout(200)
        page.reload()
        nav("Play AI")
        see("Your move")
        expect(page.locator(".moves button")).to_have_count(2)
        click("Resign")
        click("Confirm resignation")
        see("estimated accuracy")
        print("game pass", flush=True)
        nav("Game Library")
        page.locator("textarea").fill("1. f3 e5 2. g4 Qh4# 0-1")
        click("Import")
        see("Blunder")
        see("estimated accuracy")
        page.wait_for_timeout(1200)
        with page.expect_download() as d:
            click("Export PGN")
        assert "Qh4#" in Path(d.value.path()).read_text()
        nav("Tactics Trainer")
        page.get_by_text("Mistake Notebook").click()
        see("Practice ·")
        print("report pass", flush=True)
        nav("AI Personal Coach")
        click("Best move")
        see("first choice")
        page.get_by_placeholder("Ask about a move, e.g. Why Nf3?").fill("Why Nf3?")
        click("Ask coach")
        see("Nf3 ·")
        nav("Tactics Trainer")
        page.locator("button.listitem").filter(has_text="Mate in two").first.click()
        move("b3b8")
        see("Finish the mating sequence")
        move("d1d8")
        see("Solved ·")
        print("two-move mate pass", flush=True)
        nav("Game Library")
        page.locator("textarea").fill("7k/5K2/6Q1/8/8/8/8/8 w - - 0 1")
        click("Import")
        click("Analyze position")
        see("no legal escape")
        move("g6g7")
        see("What if")
        with page.expect_download() as d:
            click("Export FEN")
        assert "5KQ1" in Path(d.value.path()).read_text()
        print("coach and FEN pass", flush=True)
        for item in (
            "Training Plan",
            "Endgame Academy",
            "Performance Analytics",
            "Settings",
        ):
            print(item, flush=True)
            nav(item)
            page.wait_for_timeout(700)
            assert page.locator(".content").inner_text()
        click("Toggle theme")
        page.wait_for_timeout(300)
        expect(page.locator(".light")).to_have_count(1)
        page.set_viewport_size({"width": 375, "height": 780})
        for key in ["d", "p", "t", "c", "a", ","]:
            page.keyboard.press(key)
            page.wait_for_timeout(500)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                key
            )
        print("responsive pass", flush=True)
        with page.expect_download() as backup:
            click("Export backup")
        data = Path(backup.value.path()).read_bytes()
        assert len(json.loads(data)["games"]) == 2
        click("Delete all data")
        click("Confirm deletion")
        page.wait_for_timeout(700)
        see("Ready to train?")
        page.keyboard.press(",")
        page.locator("input[type=file]").set_input_files(
            {"name": "backup.json", "mimeType": "application/json", "buffer": data}
        )
        click("Confirm restore")
        page.wait_for_timeout(700)
        see("Chess rating")
        assert len(page.request.get(url + "/api/profile").json()["data"]["games"]) == 2
        print("backup, deletion and restore pass", flush=True)
        assert not errors and not external, (errors, external)
    except Exception:
        print(errors, external, page.locator("body").inner_text()[-900:])
        page.screenshot(path="browser-failure.png")
        raise
