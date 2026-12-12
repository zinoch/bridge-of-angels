#!/usr/bin/env python3
"""
Bridge of Angels — Behavioral Accessibility & Interactive Regression Check (Playwright)
Inspired by mgifford/ACCESSIBILITY.md §8 (Behavioral Accessibility Automation):
- Separates WCAG 2.2 Level AA baseline gates from Level AAA advisory observations.
- Tests the REAL built production bundle served by Node (dist/ + dist-server/).
- Covers: SC 1.4.4 (zoom), SC 1.4.10 (320px reflow), SC 2.4.7 / 2.4.11 (behavioral focus visible),
  SC 3.1.1 (html lang sync), SC 4.1.2 (names/roles/dialogs/Escape), plus full interactive
  regression checks on the new RankBallot (tap-to-rank + keyboard reorder) and GuessMatcher
  (accordion + auto-advance chips) mobile flows.
"""

import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_for_health(base_url: str, timeout_sec: float = 15.0) -> None:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"{base_url}/api/health", timeout=1.5) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.2)
    raise RuntimeError("Server did not become healthy in time")


def check_reflow(page, label: str, aa_failures: list[str]) -> None:
    metrics = page.evaluate(
        """() => ({
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth
        })"""
    )
    overflow = max(metrics["scrollWidth"], metrics["bodyScrollWidth"]) - metrics["innerWidth"]
    if overflow > 2:
        aa_failures.append(
            f"[SC 1.4.10 Reflow] {label}: horizontal overflow of {overflow}px "
            f"(scrollWidth={metrics['scrollWidth']}, viewport={metrics['innerWidth']})"
        )


def check_accessible_names(page, label: str, aa_failures: list[str]) -> None:
    missing = page.evaluate(
        """() => {
          const bad = [];
          const els = document.querySelectorAll('button, a[href], input, select, textarea');
          for (const el of els) {
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden' || style.display === 'none') continue;
            if (el.disabled) continue;

            const ariaLabel = (el.getAttribute('aria-label') || '').trim();
            const ariaLabelledBy = (el.getAttribute('aria-labelledby') || '').trim();
            let labelledText = '';
            if (ariaLabelledBy) {
              labelledText = ariaLabelledBy.split(/\\s+/).map(id => document.getElementById(id)?.textContent || '').join(' ').trim();
            }
            let forLabel = '';
            if (el.id) {
              const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
              if (lbl) forLabel = (lbl.textContent || '').trim();
            }
            const wrappingLabel = el.closest('label')?.textContent?.trim() || '';
            const text = (el.innerText || el.textContent || '').trim();
            const name = ariaLabel || labelledText || forLabel || wrappingLabel || text;
            if (!name) {
              bad.push(`${el.tagName.toLowerCase()}#${el.id || '(no-id)'}.${(el.className || '').toString().slice(0, 40)}`);
            }
          }
          return bad;
        }"""
    )
    for item in missing:
        aa_failures.append(f"[SC 4.1.2 Name] {label}: interactive control missing accessible name -> {item}")


def check_focus_visible_behavioral(page, label: str, max_tabs: int, aa_failures: list[str]) -> int:
    """Press real Tab keys and verify each focused element exposes a visible focus indicator."""
    checked = 0
    seen = set()
    page.keyboard.press("Tab")
    for _ in range(max_tabs):
        info = page.evaluate(
            """() => {
              const el = document.activeElement;
              if (!el || el === document.body || el === document.documentElement) return null;
              const style = getComputedStyle(el);
              const rect = el.getBoundingClientRect();
              const outlineWidth = parseFloat(style.outlineWidth || '0');
              const hasOutline = style.outlineStyle !== 'none' && outlineWidth >= 1.5;
              const hasShadow = style.boxShadow && style.boxShadow !== 'none';
              return {
                tag: el.tagName.toLowerCase(),
                id: el.id || '',
                text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40),
                hasOutline,
                outlineWidth,
                hasShadow,
                top: rect.top,
                bottom: rect.bottom,
                height: rect.height
              };
            }"""
        )
        if not info:
            break
        sig = f"{info['tag']}#{info['id']}:{info['text']}"
        if sig in seen:
            break
        seen.add(sig)
        checked += 1
        if not info["hasOutline"] and not info["hasShadow"]:
            aa_failures.append(f"[SC 2.4.7 Focus Visible] {label}: no visible focus indicator on {sig}")
        page.keyboard.press("Tab")
    return checked


def check_touch_targets(page, label: str, aa_failures: list[str], aaa_advisories: list[str]) -> None:
    report = page.evaluate(
        """() => {
          const underAA = [];
          let total = 0;
          let underAAA = 0;
          const els = document.querySelectorAll('button, input, select, textarea');
          for (const el of els) {
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden' || style.display === 'none') continue;
            total++;
            if (rect.width < 24 || rect.height < 24) {
              underAA.push(`${el.tagName.toLowerCase()}#${el.id || ''}(${Math.round(rect.width)}x${Math.round(rect.height)})`);
            }
            if (rect.width < 44 || rect.height < 44) {
              underAAA++;
            }
          }
          return { total, underAA, underAAA };
        }"""
    )
    for item in report["underAA"]:
        aa_failures.append(f"[SC 2.5.8 Target Size AA] {label}: target smaller than 24x24px -> {item}")
    if report["total"] > 0:
        aaa_advisories.append(
            f"[SC 2.5.5 Target Size AAA advisory] {label}: "
            f"{report['total'] - report['underAAA']}/{report['total']} controls meet 44x44px preferred target"
        )


def main() -> int:
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dist_server = os.path.join(repo_root, "dist-server", "server", "index.js")
    if not os.path.exists(dist_server):
        print("ERROR: dist-server/server/index.js not found. Run `npm run build` first.", file=sys.stderr)
        return 1

    port = find_free_port()
    base_url = f"http://127.0.0.1:{port}"
    env = os.environ.copy()
    env["PORT"] = str(port)
    env["NODE_ENV"] = "production"

    proc = subprocess.Popen(
        ["node", dist_server],
        cwd=repo_root,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    aa_failures: list[str] = []
    aaa_advisories: list[str] = []
    console_errors: list[str] = []
    checks_passed: list[str] = []

    try:
        wait_for_health(base_url)

        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/usr/bin/google-chrome",
                headless=True,
                args=["--no-sandbox", "--disable-gpu"],
            )

            # 1) Desktop TitlePage (1280x800): Viewport zoom, lang toggle, Focus Visible, Rules Dialog Escape + focus restore
            ctx_desktop = browser.new_context(viewport={"width": 1280, "height": 800})
            page = ctx_desktop.new_page()
            page.on("pageerror", lambda err: console_errors.append(f"pageerror(/): {err}"))
            page.goto(base_url, wait_until="networkidle")

            viewport_content = page.locator('meta[name="viewport"]').get_attribute("content") or ""
            if "user-scalable=no" in viewport_content or "maximum-scale=1" in viewport_content:
                aa_failures.append(f"[SC 1.4.4 Resize Text] Viewport blocks pinch-zoom: {viewport_content}")
            else:
                checks_passed.append("SC 1.4.4 viewport allows pinch-to-zoom")

            # SC 3.1.1 html lang sync on EN <-> KR toggle (default is English)
            lang_before = page.evaluate("document.documentElement.lang")
            page.locator("#lang-toggle-stage").click()
            lang_after = page.evaluate("document.documentElement.lang")
            if lang_before != "en" or lang_after != "ko":
                aa_failures.append(f"[SC 3.1.1 Language] <html lang> expected 'en'->'ko' (got '{lang_before}'->'{lang_after}')")
            else:
                checks_passed.append("SC 3.1.1 <html lang> defaults to 'en' and dynamically syncs en <-> ko")
            page.locator("#lang-toggle-stage").click()  # restore en

            check_accessible_names(page, "/ (desktop)", aa_failures)
            focused_count = check_focus_visible_behavioral(page, "/ (desktop)", 14, aa_failures)
            checks_passed.append(f"SC 2.4.7 behavioral Tab focus visible verified across {focused_count} controls on /")

            # Rules modal: role=dialog, Escape close, focus restore
            page.locator("#title-guide-btn").click()
            dialog = page.locator('[role="dialog"][aria-modal="true"]')
            dialog.wait_for(state="visible", timeout=3000)
            page.keyboard.press("Escape")
            dialog.wait_for(state="hidden", timeout=3000)
            restored_id = page.evaluate("document.activeElement?.id || ''")
            if restored_id != "title-guide-btn":
                aa_failures.append(f"[SC 2.4.3 Focus Order] Rules modal Escape did not restore focus (active='{restored_id}')")
            else:
                checks_passed.append("SC 2.1.2 / 4.1.2 Rules dialog Escape close & focus restore")

            # 2) 320px Reflow checks across /, /play, /sim, /host
            ctx_320 = browser.new_context(viewport={"width": 320, "height": 640})
            p320 = ctx_320.new_page()
            for route in ["/", "/play", "/sim", "/host"]:
                p320.goto(f"{base_url}{route}", wait_until="networkidle")
                p320.wait_for_timeout(450)
                check_reflow(p320, f"{route} @320px", aa_failures)
                check_accessible_names(p320, f"{route} @320px", aa_failures)
                check_touch_targets(p320, f"{route} @320px", aa_failures, aaa_advisories)
            checks_passed.append("SC 1.4.10 320px Reflow & SC 2.5.8 target size verified on /, /play, /sim, /host")
            ctx_320.close()

            # 3) Live Interactive Regression + A11y Test: Host + Mobile Phone through BRAND_RANKING & GUESS_CREATOR
            host_page = ctx_desktop.new_page()
            host_page.on("pageerror", lambda err: console_errors.append(f"pageerror(/host): {err}"))
            host_page.goto(f"{base_url}/host", wait_until="networkidle")
            host_page.locator("#host-header-code").wait_for(state="visible", timeout=6000)
            room_code = host_page.locator("#host-header-code").inner_text().strip()

            # Test Host Takeover modal Escape + focus restore
            host_page.locator("#host-takeover-open-btn").click()
            host_dialog = host_page.locator('[role="dialog"][aria-modal="true"]')
            host_dialog.wait_for(state="visible", timeout=3000)
            host_page.keyboard.press("Escape")
            host_dialog.wait_for(state="hidden", timeout=3000)
            restored_host_id = host_page.evaluate("document.activeElement?.id || ''")
            if restored_host_id != "host-takeover-open-btn":
                aa_failures.append(f"[SC 2.4.3 Focus Order] Takeover modal Escape did not restore focus (active='{restored_host_id}')")
            else:
                checks_passed.append("SC 2.1.2 / 4.1.2 Host Takeover dialog Escape close & focus restore")

            # Add 5 demo bots
            host_page.locator("#add-demo-bots-btn").click()
            host_page.wait_for_timeout(500)

            # Mobile player joins the live room (390x844 iPhone viewport)
            ctx_phone = browser.new_context(viewport={"width": 390, "height": 844})
            phone = ctx_phone.new_page()
            phone.on("pageerror", lambda err: console_errors.append(f"pageerror(/play): {err}"))
            phone.goto(f"{base_url}/play?code={room_code}", wait_until="networkidle")
            phone.locator("#play-name-input").fill("AngelTester")
            phone.locator("#play-join-btn").click()
            phone.locator("#play-phase-title").wait_for(state="visible", timeout=6000)

            # Advance LOBBY -> BRANDING
            host_page.locator("#host-start-game-btn").click()
            phone.locator("#startup-name-input").wait_for(state="visible", timeout=6000)
            phone.locator("#startup-name-input").fill("CloudBridge")
            phone.locator("#submit-startup-btn").click()
            host_page.wait_for_timeout(1600)  # let 5 bots finish submitting

            # Advance BRANDING -> BRAND_RANKING (tests new RankBallot UI!)
            host_page.locator("#host-advance-btn").click()
            phone.locator("#submit-brand-ballot-btn").wait_for(state="visible", timeout=6000)
            phone.wait_for_timeout(300)
            check_reflow(phone, "BRAND_RANKING @390px", aa_failures)
            check_accessible_names(phone, "BRAND_RANKING @390px", aa_failures)
            check_touch_targets(phone, "BRAND_RANKING @390px", aa_failures, aaa_advisories)

            # Tap 3 unranked startups -> verify #1, #2, #3 appear and submit button enables
            submit_ballot = phone.locator("#submit-brand-ballot-btn")
            if not submit_ballot.is_disabled():
                aa_failures.append("[Regression RankBallot] Submit button should be disabled before picking top 3")

            for rank_num in [1, 2, 3]:
                phone.locator("button", has_text=f"#{rank_num}").first.click()
                phone.wait_for_timeout(120)

            if submit_ballot.is_disabled():
                aa_failures.append("[Regression RankBallot] Submit button stayed disabled after picking 3 startups")

            # Keyboard ArrowUp reorder test on rank #2 handle
            drag_handles = phone.locator('button[aria-label*="reorder"]')
            before_first = drag_handles.nth(0).get_attribute("aria-label") or ""
            drag_handles.nth(1).focus()
            phone.keyboard.press("ArrowUp")
            phone.wait_for_timeout(150)
            after_first = drag_handles.nth(0).get_attribute("aria-label") or ""
            if before_first == after_first:
                aa_failures.append("[SC 2.1.1 / 2.5.7 RankBallot] Keyboard ArrowUp on drag handle did not reorder #2 to #1")
            else:
                checks_passed.append("RankBallot tap-to-rank + keyboard ArrowUp reorder verified")

            submit_ballot.click()
            phone.wait_for_timeout(400)

            # Advance BRAND_RANKING -> BRAND_RESULTS -> GUESS_CREATOR (tests new GuessMatcher Accordion!)
            host_page.locator("#host-advance-btn").click()
            host_page.wait_for_timeout(350)
            host_page.locator("#host-advance-btn").click()
            phone.locator("#submit-guesses-btn").wait_for(state="visible", timeout=6000)
            phone.wait_for_timeout(300)
            check_reflow(phone, "GUESS_CREATOR @390px", aa_failures)
            check_accessible_names(phone, "GUESS_CREATOR @390px", aa_failures)
            check_touch_targets(phone, "GUESS_CREATOR @390px", aa_failures, aaa_advisories)

            # First accordion card must be open by default
            expanded_headers = phone.locator('button[aria-expanded="true"]')
            if expanded_headers.count() != 1:
                aa_failures.append(f"[Regression GuessMatcher] Expected 1 expanded accordion card, got {expanded_headers.count()}")

            # One-tap match all 5 startups via the big name chips & verify auto-advance
            for _ in range(5):
                # Click first available unassigned founder chip inside the open panel
                open_panel = phone.locator('[id^="guess-panel-"]').first
                open_panel.wait_for(state="visible", timeout=3000)
                # Primary chips are buttons with min-h-[42px]
                open_panel.locator('button.min-h-\\[42px\\]').first.click()
                phone.wait_for_timeout(160)

            submit_guesses = phone.locator("#submit-guesses-btn")
            if submit_guesses.is_disabled():
                aa_failures.append("[Regression GuessMatcher] Submit button remained disabled after matching all 5 startups")
            else:
                submit_guesses.click()
                phone.wait_for_timeout(350)
                checks_passed.append("GuessMatcher accordion one-tap chips + auto-advance + submit verified")

            ctx_phone.close()
            ctx_desktop.close()
            browser.close()

    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()

    print("\n=== Bridge of Angels — Playwright Behavioral Accessibility & Regression Report ===")
    print("Passed checks:")
    for c in checks_passed:
        print(f"  [PASS] {c}")

    print("\nLevel AAA Advisory Notes (informational, non-blocking per ACCESSIBILITY.md §8):")
    for adv in aaa_advisories:
        print(f"  [INFO] {adv}")

    if console_errors:
        print("\nUncaught Runtime Errors:")
        for e in console_errors:
            print(f"  [ERR]  {e}")

    if aa_failures:
        print("\nWCAG 2.2 AA / Regression Failures:")
        for f in aa_failures:
            print(f"  [FAIL] {f}")
        return 1

    if console_errors:
        return 1

    print("\nALL BEHAVIORAL ACCESSIBILITY & REGRESSION CHECKS PASSED (0 AA failures, 0 runtime errors).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
