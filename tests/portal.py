"""Optional end-to-end test. Run npm run build, then python tests/portal.py.

Requires Python Playwright and either Chromium on PATH or a Playwright Chromium
installation. Every run creates a private loopback server and a disposable DB.
"""
import csv
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def check_mobile(page):
    page.set_viewport_size({"width": 360, "height": 780})
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")


def check_calendar(page):
    with page.expect_download() as downloaded:
        button(page, "Download calendar file").click()
    data = downloaded.value.path().read_text()
    assert "BEGIN:VEVENT" in data and "example.com" not in data and "/client#" not in data


def exercise(browser, origin, password):
    visitor = browser.new_page(base_url=origin)
    team = browser.new_page(base_url=origin)
    errors = []
    for page in [visitor, team]:
        page.on("pageerror", lambda error: errors.append(error))
        page.set_default_timeout(7000)

    visitor.goto("/")
    button(visitor, "Next example").click()
    expect(visitor.locator(".sculpture")).to_have_attribute("src", "/art/clipboard.webp")
    button(visitor, "Previous example").click()
    visitor.get_by_role("link", name="Discuss automation", exact=True).click()
    button(visitor, "Later dates").click()
    button(visitor, "Earlier dates").click()
    visitor.locator(".slots button").first.click()
    visitor.locator(".sheet summary").click()
    expect(visitor.get_by_label("Area of interest")).to_have_value("Task automation")
    button(visitor, "Confirm booking").click()
    expect(visitor.locator('[name="name"]')).to_be_focused()
    expect(visitor.locator('[name="consent"]')).to_have_attribute("aria-invalid", "true")
    visitor.get_by_label("Your name").fill("Test contact")
    visitor.get_by_label("Email address").fill("test@example.com")
    visitor.get_by_label("Phone number").fill("+353 123")
    button(visitor, "Confirm booking").click()
    expect(visitor.locator('[name="phone"]')).to_be_focused()
    visitor.get_by_label("Phone number").fill("+353 123 456 78")
    visitor.get_by_label("Company (optional)").fill('=SUM(1,2) "Test"')
    visitor.get_by_label("Budget (optional)").select_option(index=2)
    visitor.get_by_label("What can we help with?").fill("Please call us about our order process.")
    visitor.get_by_role("link", name="Prefer to send a message?").click()
    expect(visitor.get_by_label("Phone (optional)")).to_have_value("+353 123 456 78")
    assert "test@example.com" not in visitor.url
    visitor.get_by_role("link", name="Prefer a free call?").click()
    expect(visitor.get_by_label("Company (optional)")).to_have_value('=SUM(1,2) "Test"')
    button(visitor, "Change time").click()
    visitor.locator(".slots button").first.click()
    expect(visitor.get_by_label("What can we help with?")).to_have_value("Please call us about our order process.")
    expect(visitor.get_by_label("Budget (optional)")).to_have_value("€2,000 – €5,000")
    visitor.get_by_role("checkbox").check()
    button(visitor, "Confirm booking").click()
    visitor.get_by_role("link", name="Open conversation").click()
    expect(visitor.get_by_text("Upcoming call")).to_be_visible()
    private_link = visitor.url
    assert "/client#" in private_link
    check_calendar(visitor)
    check_mobile(visitor)
    button(visitor, "Change time").click()
    dialog = visitor.get_by_role("dialog")
    expect(button(visitor, "Confirm new time")).to_be_disabled()
    dialog.get_by_label("New day").select_option(index=1)
    dialog.get_by_label("New time (Irish time)").select_option(index=1)
    booked_slot = dialog.get_by_label("New time (Irish time)").input_value()
    button(visitor, "Confirm new time").click()
    expect(visitor.get_by_text("Call moved.", exact=False)).to_be_visible()
    check_mobile(visitor)
    assert booked_slot not in visitor.request.get("/api/slots").json()["slots"]
    button(visitor, "Cancel call").click()
    button(visitor, "Keep current time").click()
    expect(dialog).to_have_count(0)
    expect(visitor.get_by_text("Upcoming call")).to_be_visible()

    team.goto("/admin")
    team.get_by_label("Password", exact=True).fill(password)
    button(team, "Sign in").click()
    expect(team.get_by_role("heading", name="Test contact")).to_be_visible()
    team.get_by_label("Status", exact=True).select_option("Contacted")
    expect(team.get_by_label("Status", exact=True)).to_have_value("Contacted")
    button(team, "Assign owner or follow-up").click()
    today = team.evaluate("new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Dublin'}).format(new Date())")
    team.get_by_label("Lead owner").fill("Niamh")
    team.get_by_label("Follow-up date").fill(today)
    team.locator("#p-notes").fill("Private follow-up note")
    button(team, "Save details").click()
    expect(button(team, "Saved")).to_be_visible()
    team.reload()
    expect(team.get_by_text("Niamh").first).to_be_visible()
    button(team, "Due follow-ups (1)").click()
    expect(button(team, "Due follow-ups (1)")).to_have_attribute("aria-pressed", "true")
    with team.expect_download() as downloaded:
        button(team, "Export CSV (1)").click()
    with downloaded.value.path().open(encoding="utf-8-sig", newline="") as stream:
        lead, = list(csv.DictReader(stream))
    assert lead["Owner"] == "Niamh" and lead["Follow-up date"] == today
    assert lead["Company"] == "'=SUM(1,2) \"Test\"" and lead["Phone"].startswith("'+353")
    assert "Private follow-up note" not in str(lead) and "order process" not in str(lead)
    button(team, "Edit assignment").click()
    team.get_by_label("Follow-up date").fill("")
    button(team, "Save details").click()
    expect(button(team, "Due follow-ups (1)")).to_have_count(0)
    button(team, "Conversation").click()
    team.get_by_label("Message", exact=True).fill("Thanks, let’s discuss on the call.")
    button(team, "Send").click()
    expect(team.get_by_text("Thanks, let’s discuss on the call.")).to_be_visible()
    button(visitor, "Refresh").click()
    expect(visitor.get_by_text("Thanks, let’s discuss on the call.")).to_be_visible()
    expect(visitor.get_by_text("Private follow-up note")).to_have_count(0)
    visitor.get_by_label("Message", exact=True).fill("Sounds good.")
    button(visitor, "Send").click()
    expect(visitor.get_by_text("Sounds good.")).to_be_visible()
    button(team, "Refresh").click()
    expect(team.get_by_text("Sounds good.")).to_be_visible()

    button(team, "Manage").click()
    check_calendar(team)
    team.locator("#p-slot").select_option(index=2)
    moved = team.locator("#p-slot").input_value()
    button(team, "Reschedule").click()
    expect(team.get_by_role("dialog")).to_have_count(0)
    button(team, "Schedule").click()
    slots = visitor.request.get("/api/slots").json()["slots"]
    team.get_by_label("Date to block").fill(slots[-1][:10])
    button(team, "Block").click()
    expect(button(team, "Unblock")).to_be_visible()
    assert slots[-1] not in visitor.request.get("/api/slots").json()["slots"]
    button(team, "Unblock").click()
    expect(button(team, "Unblock")).to_have_count(0)
    check_mobile(team)
    team.locator(".p-call").first.click()
    expect(team.get_by_role("heading", name="Test contact")).to_be_visible()
    check_mobile(team)
    button(visitor, "Refresh").click()
    expect(button(visitor, "Refresh")).to_be_enabled()
    button(visitor, "Cancel call").click()
    button(visitor, "Confirm cancellation").click()
    expect(visitor.get_by_text("Call cancelled.", exact=False)).to_be_visible()
    expect(visitor.get_by_role("heading", name="Arrange a call")).to_be_visible()
    expect(button(visitor, "Cancel call")).to_have_count(0)
    assert moved in visitor.request.get("/api/slots").json()["slots"]
    button(team, "Refresh").click()
    expect(team.get_by_text("No call scheduled")).to_be_visible()
    button(team, "Website").click()
    team.get_by_label("Contact email").fill("hello@example.com")
    team.get_by_label("Workplace 1").fill("")
    team.locator('[name="network-lead"]').fill("Sample project lead")
    team.locator('[name="network-bio"]').fill("Runs workshops with the dispatch team.")
    team.get_by_label("Workflow review (€)").fill("495")
    team.locator('[name="answer-tools"]').fill("Our editable answer.")
    team.locator('[name="summary-workflow-automation"]').fill("Our editable service.")
    button(team, "Publish changes").click()
    expect(team.get_by_text("Changes published.")).to_be_visible()
    settings = visitor.request.get("/api/settings").json()
    assert settings["reviewPrice"] == "495" and settings["email"] == "hello@example.com"
    assert settings["network-0"] == ""
    about = visitor.request.get("/about").text()
    assert "Sample project lead" in about and "Runs workshops" in about and "at Meta," not in about
    assert 'data-employer="Meta"' not in visitor.request.get("/").text()
    check_mobile(team)

    button(team, "Blog").click()
    button(team, "New article").click()
    team.get_by_label("Article title").fill("Dispatch in practice")
    button(team, "Save draft").click()
    expect(team.get_by_text("Draft saved.")).to_be_visible()
    article_path = "/blog/dispatch-in-practice"
    assert visitor.request.get(article_path).status == 404
    team.get_by_label("Category", exact=True).fill("Dispatch")
    team.get_by_label("Summary", exact=True).fill("A check for the dispatch desk.")
    team.get_by_label("Heading 1", exact=True).fill("Compare your records")
    team.get_by_label("Text 1", exact=True).fill("Look at the order first.")
    team.get_by_label("Key takeaway").fill("Count the items before dispatch.")
    team.get_by_label("Source name 1").fill("Sample evidence")
    team.get_by_label("Source link 1").fill("https://example.com/research")
    button(team, "Preview").click()
    expect(team.locator(".be-preview")).to_contain_text("Look at the order first.")
    check_mobile(team)
    team.once("dialog", lambda d: d.accept())
    button(team, "Publish").click()
    expect(team.get_by_text("Article published.")).to_be_visible()
    article = visitor.request.get(article_path)
    assert article.ok and "Look at the order first." in article.text()
    team.once("dialog", lambda d: d.accept())
    button(team, "Unpublish").click()
    expect(team.get_by_text("Article unpublished.")).to_be_visible()
    assert visitor.request.get(article_path).status == 404

    button(team, "Inbox").click()
    button(team, "Access").click()
    button(team, "Replace private link").click()
    team.get_by_role("dialog").get_by_role("button", name="Replace private link").click()
    expect(button(team, "Copy private link")).to_be_visible()
    visitor.goto(private_link)
    visitor.reload()
    expect(visitor.get_by_text("Could not open this conversation")).to_be_visible()
    button(team, "Delete enquiry").click()
    team.get_by_role("dialog").get_by_role("button", name="Delete enquiry").click()
    expect(team.get_by_text("Your inbox is empty")).to_be_visible()
    button(team, "Sign out").click()
    expect(button(team, "Sign in")).to_be_visible()
    assert team.request.get("/api/admin/enquiries").status == 401
    visitor.goto("/")
    expect(visitor.get_by_text("Our editable service.")).to_be_visible()
    visitor.get_by_text("Do we need to replace our existing software?").click()
    expect(visitor.get_by_text("Our editable answer.")).to_be_visible()
    visitor.get_by_role("link",name="Ask us directly").click()
    expect(visitor.get_by_label("Company (optional)")).to_be_hidden()
    visitor.get_by_label("Your name").fill("Another contact")
    visitor.get_by_label("Email address").fill("another@example.com")
    visitor.get_by_label("What can we help with?").fill("I have a question.")
    visitor.get_by_role("checkbox").check()
    # Lose the first response after the server commits. A retry should recover
    # the very same conversation and must never create a second enquiry.
    accepted = []

    def lose_first_response(route):
        response = route.fetch()
        accepted.append(response.json())
        route.abort()

    visitor.route("**/api/enquiries", lose_first_response, times=1)
    button(visitor, "Send message").click()
    expect(visitor.get_by_text("We couldn’t confirm receipt.", exact=False)).to_be_visible()
    button(visitor, "Send message").click()
    expect(visitor.get_by_text("Message received",exact=False)).to_be_visible()
    assert accepted[0]["token"] in visitor.url
    visitor.get_by_role("link",name="Open conversation").click()
    expect(visitor.get_by_role("heading",name="Arrange a call")).to_be_visible()
    expect(button(visitor, "Change time")).to_have_count(0)
    assert not errors, errors


if __name__ == "__main__":
    if not (ROOT / "dist/index.html").exists():
        raise SystemExit("Build the app first with npm run build.")
    with tempfile.TemporaryDirectory() as data, sync_playwright() as playwright:
        password = secrets.token_urlsafe(24)
        env = dict(os.environ, DATA_DIR=data, ADMIN_PASSWORD=password, HOST="127.0.0.1",
                   PORT="0", PUBLIC_ORIGIN="", TRUST_PROXY_HOPS="0", RESEND_API_KEY="", TEAM_ALERTS="false")
        server = subprocess.Popen(
            ["node", "server.mjs"], cwd=ROOT, env=env, stdout=subprocess.PIPE, text=True
        )
        try:
            port = int(server.stdout.readline().strip().split()[-1])
            browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
            try:
                exercise(browser, f"http://127.0.0.1:{port}", password)
                print("Validation, optional fields, draft recovery, retry protection, booking, self-service, portal, calendar, settings, blog publishing and access tests passed.")
            finally:
                browser.close()
        finally:
            server.terminate()
            server.wait(timeout=10)
