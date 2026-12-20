"""Owner and two independent sales workspaces. Disposable local data only."""
import os
import secrets
import shutil
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'evidence/reps'
OUT.mkdir(exist_ok=True, parents=True)


def exercise(browser, origin, password):
    a, r, b = [browser.new_page(base_url=origin, viewport=dict(width=1360, height=940),
                                reduced_motion="reduce") for _ in range(3)]
    anon = browser.new_context(base_url=origin)
    errors = []
    for page in [a, r, b]:
        page.set_default_timeout(7000)
        page.on("pageerror", lambda e: errors.append(e))
        page.on("dialog", lambda d: d.accept())

    def button(page, title):
        return page.get_by_role('button', name=title, exact=True)

    def click(page, title):
        button(page, title).click()

    def snap(page, name):
        assert page.locator('.tm-setup').count() == 0
        assert '#activate=' not in page.url
        page.evaluate('window.scrollTo(0,0)')
        page.screenshot(path=OUT / (name + '.png'), animations='disabled')

    def check_sizes(page, name):
        for width in [320, 390, 768, 1024, 1360]:
            page.set_viewport_size(dict(width=width, height=940))
            actual = page.evaluate('document.documentElement.scrollWidth')
            assert actual <= width, (name, width, actual)

    a.goto('/admin/sales#team')
    a.get_by_label('Password', exact=True).fill(password)
    click(a, 'Sign in')
    expect(button(a, 'Create login')).to_be_visible()
    r.goto('/admin/rep')
    expect(r.get_by_role('heading', name='Sales sign in')).to_be_visible()
    check_sizes(r, 'Sign in')
    snap(r, 'sales-signin')

    def invite(tab, name, email):
        secret = secrets.token_urlsafe(27)
        a.get_by_label('Full name').fill(name)
        a.get_by_label('Work email').fill(email)
        click(a, 'Create login')
        ticket = a.get_by_label('Private setup link').input_value()
        click(a, 'Dismiss link')
        tab.goto(ticket)
        tab.get_by_label('New password', exact=True).fill(secret)
        tab.get_by_label('Confirm password', exact=True).fill(secret)
        click(tab, 'Activate account')
        expect(tab.get_by_role('heading', name='My sales')).to_be_visible()
        assert '#' not in tab.url
        return secret

    email = 'maeve@example.org'
    secret = invite(r, 'Maeve Ryan', email)
    invite(b, 'Liam Byrne', 'liam@example.org')
    click(r, 'Sign out')
    r.get_by_label('Work email').fill(email)
    r.get_by_label('Password', exact=True).fill(secret)
    click(r, 'Sign in')
    expect(r.get_by_role('heading', name='My sales')).to_be_visible()
    print('PASS  Owner and two separate sign-ins, private activation and repeat login.', flush=True)
    company = 'Sample Logistics Limited'
    assert a.request.post('/api/admin/sales', data=dict(action='add', company=company,
                           channel='Referral', sector='Logistics'), headers={'Origin': origin}).ok
    click(a, 'Refresh team')
    expect(a.get_by_text('2 active · 2 total')).to_be_visible()
    a.get_by_role('combobox', name='Assign to', exact=True).select_option('1')
    a.get_by_role('checkbox', name=company, exact=True).check()
    click(a, 'Assign accounts')
    expect(a.locator('.sl-success')).to_contain_text('1 account transferred')
    check_sizes(a, 'Team')
    snap(a, 'team')
    click(r, 'Refresh sales')
    expect(r.locator('button.sl-item')).to_have_count(1)
    click(b, 'Refresh sales')
    expect(b.locator('button.sl-item')).to_have_count(0)
    assert b.request.get('/api/admin/rep/sales').json()['items'] == []
    assert r.request.get('/api/admin/team').status in [401, 403]
    for title in ['Export CSV', 'Generate leads', 'Team', 'Revenue plan', 'Incoming']:
        expect(button(r, title)).to_have_count(0)
    check_sizes(r, 'My sales')
    snap(r, 'sales-workspace')
    print('PASS  Team account assignment, private records and owner-only controls.', flush=True)
    click(r, 'Pitch kit')
    kit = r.locator('.pk-kit')
    expect(kit).to_be_visible()
    r.get_by_label('Buyer scenario').select_option('job')
    r.get_by_label('Comparison', exact=True).select_option('Consulting.ie')
    r.get_by_label('Buyer concern').select_option('1')
    expect(kit).to_contain_text('€155')
    for title in ['Foldline-Pitch.pdf', 'Foldline-Pitch.pptx', 'FREELANCE-SALES.md',
                  'COMPETITIVE-RESEARCH.md', 'Foldline-Field-Guide.pdf']:
        path = '/api/admin/rep/materials/' + title
        expect(kit.locator('a[href="' + path + '"]')).to_have_count(1)
        assert anon.request.get(path).status == 401
        for client in [a, r]:
            res = client.request.get(path)
            assert res.ok and res.body() == (ROOT / title).read_bytes()
            assert 'no-store' in res.headers['cache-control']
    anon.close()
    check_sizes(r, 'Pitch kit')
    snap(r, 'pitch-kit')
    print('PASS  Interactive buyer scenario, comparison, objection and five protected files.', flush=True)
    click(r, 'Pipeline')
    r.locator('button.sl-item').first.click()

    def field(name):
        return r.locator('.sales [name="' + name + '"]')

    def save():
        with r.expect_response(lambda response: response.url.endswith('/api/admin/rep/sales')
                                and response.request.method == 'POST') as result:
            click(r, 'Save account')
        assert result.value.ok, result.value.json().get('error')
        expect(r.locator('.sl-success')).to_contain_text('Account saved')

    field('stage').select_option('Ready')
    field('permission').select_option('Requested call')
    field('proof').fill('Buyer requested callback at a workshop.')
    field('contact').fill('buyer@example.org')
    field('rival').select_option('Consulting.ie')
    field('evaluation').fill('Compare a sample delivery.')
    field('plan').select_option('automationPrice')
    expect(field('fee')).to_have_value('1950')
    save()
    expect(button(r, 'Create booking link')).to_be_visible()
    field('stage').select_option('Held')
    r.get_by_label('I confirm a discovery', exact=False).check()
    save()
    field('stage').select_option('Qualified')
    field('value').fill('8000')
    field('decision').fill('Site manager by Friday')
    field('impact').fill('Lost time on exceptions')
    field('problem').fill('Missing items in deliveries')
    save()
    expect(r.get_by_text('Handed to the owner', exact=False)).to_be_visible()
    expect(field('stage').locator('option[value="Proposal"]')).to_have_count(0)
    check_sizes(r, 'Qualification')
    click(r, 'All accounts')
    for tab in [r, a]:
        click(tab, 'Refresh sales')
        click(tab, 'Funnel')
        if tab == a:
            a.get_by_label('Filter representative').select_option('2')
            expect(a.locator('.f-record')).to_have_count(0)
            a.get_by_label('Filter representative').select_option('1')
        tab.get_by_label('Filter source').select_option('Referral')
        tab.locator('.f-bars button').filter(has_text='Qualified').click()
        expect(tab.locator('.f-record')).to_contain_text(company)
        expect(tab.locator('.f-goals')).to_contain_text('/ 375')
        check_sizes(tab, 'Funnel')
    snap(a, 'funnel')
    print('PASS  Discovery, current one-off price, handover, personal and filtered team funnels.', flush=True)
    a.locator('.f-record').click()
    a.locator('.sales [name=stage]').select_option('Proposal')
    click(a, 'Save account')
    expect(a.locator('.sl-success')).to_contain_text('Account saved')
    a.locator('.sales [name=stage]').select_option('Signed')
    a.locator('.sales [name=reference]').fill('ORDER-EXAMPLE-001')
    a.locator('.sales [name=start]').fill(a.request.get('/api/admin/sales').json()['day'])
    a.get_by_label('I checked the accepted order').check()
    click(a, 'Save account')
    expect(a.locator('.sl-title .sl-tag')).to_have_text('Won')
    click(a, 'All accounts')
    click(a, 'Funnel')
    expect(a.locator('.f-totals strong').first).to_have_text('€0')
    expect(a.locator('.f-totals strong').nth(1)).to_have_text('€1,950')
    print('PASS  Owner proposal, order acceptance and one-off reporting with zero ARR.', flush=True)
    click(a, 'Team')
    person = a.locator('.tm-person').filter(has_text=email)
    click(person, 'Disable access')
    expect(person.locator('.tm-status')).to_have_text('disabled')
    click(r, 'Refresh sales')
    expect(r.get_by_role('heading', name='Sales sign in')).to_be_visible()
    assert r.request.get('/api/admin/rep/materials/Foldline-Pitch.pdf').status == 401
    assert b.request.get('/api/admin/rep/session').ok
    assert not errors, errors
    print('PASS  Suspension, revoked downloads, isolation and five widths from 320 to 1360px.')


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
            finally:
                browser.close()
        finally:
            server.terminate()
            server.wait(timeout=10)
