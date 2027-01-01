"""Public acceptance checks for the built website.

Run npm run build followed by python tests/public.py. Requires Python 3.10+,
Playwright and Chromium. Each run uses an isolated SQLite database on a local
temporary port. No external link is opened. Network failures are simulated
only inside the test browser. Results are saved to evidence/public.json.
"""
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import tempfile
from urllib.parse import urlparse, parse_qs

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'evidence' / 'public.json'
WIDTHS = (320, 390, 768, 1024, 1440)
SERVICES = ['/services/' + end for end in (
    'workflow-automation', 'custom-software', 'ai-implementation', 'systems-integration')]
INDUSTRIES = ['/industries/' + end for end in (
    'logistics', 'field-services', 'professional-services')]
PUBLIC = ['/', '/book', '/contact', '/about', '/privacy', '/demo', '/blog', *SERVICES, *INDUSTRIES]


def text(locator):
    return ' '.join(locator.inner_text().split())


def click(page, label):
    page.get_by_role('button', name=label, exact=True).click()


def focus(page):
    return page.evaluate("document.activeElement.name || document.activeElement.tagName")


def ready(page):
    page.evaluate("document.fonts.ready")
    page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r())))")


class Document(HTMLParser):
    """Parse server HTML without running JavaScript."""

    def __init__(self, source):
        super().__init__()
        self.lang = self.description = ''
        self.title = self.h1 = ''
        self.in_title = self.in_h1 = False
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'html':
            self.lang = values.get('lang')
        if tag == 'meta' and values.get('name') == 'description':
            self.description = values.get('content', '')
        if tag == 'title':
            self.in_title = True
        if tag == 'h1':
            self.in_h1 = True

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False
        if tag == 'h1':
            self.in_h1 = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_h1:
            self.h1 += data


class Audit:
    def __init__(self, browser, origin):
        self.browser = browser
        self.origin = origin
        self.cases = []
        self.errors = []
        self.offsite = set()
        self.routes = []
        self.page = browser.new_page(base_url=origin, viewport={'width': 1440, 'height': 850},
                                     timezone_id='America/Los_Angeles', reduced_motion='reduce')
        self.page.set_default_timeout(3700)
        self.page.set_default_navigation_timeout(7000)
        self.page.on('pageerror', lambda error: self.errors.append(str(error)[:150]))
        self.page.route('**/*', self.local_only)

    def local_only(self, route):
        url = route.request.url
        if url.startswith((self.origin + '/', 'data:', 'blob:')):
            route.continue_()
        else:
            self.offsite.add(urlparse(url).hostname or 'external request')
            route.abort()

    def case(self, area, task, expected, passed, observed):
        item = {'id': f'WEB-{len(self.cases) + 1:03}', 'area': area, 'task': task,
                'expected': expected, 'observed': str(observed),
                'status': 'pass' if passed else 'fail'}
        self.cases.append(item)
        if not passed:
            print(f"{item['id']} {task} → {observed}", flush=True)

    def group(self, task, fn, *args):
        try:
            fn(*args)
        except Exception as error:
            info = str(error).strip().splitlines()[:3]
            info = re.sub(r'#[A-Za-z0-9_-]{20,}', '#[private]', ' '.join(info))
            self.case('Incomplete flow', task, 'Finish the flow without a browser error', False,
                      type(error).__name__ + ' ' + info[:280])

    def open(self, path, width=1440):
        self.page.set_viewport_size({'width': width, 'height': 850})
        response = self.page.goto(path)
        ready(self.page)
        return response

    def route(self, path):
        p = self.page
        response = self.open(path)
        doc = Document(response.text())
        self.case('Discovery', f'Open {path} without waiting for JavaScript',
                  'HTTP 200, Irish English, a page title, summary and main heading in HTML',
                  response.status == 200 and doc.lang == 'en-IE' and 'Foldline' in doc.title
                  and doc.h1.strip() and doc.description.strip(),
                  f'{response.status} · {doc.lang} · {doc.title} · description {len(doc.description)} characters · H1 {doc.h1[:80]}')
        if response.status != 200:
            return
        self.routes.append(path)
        issues = p.evaluate("""() => {
            const issues=[];
            for(const selector of ['main','h1','header nav','footer']) {
              if(!document.querySelector(selector)) issues.push('Missing '+selector)
            }
            if(document.querySelectorAll('h1').length!==1) issues.push('Expected one H1')
            let previous=0;
            for(const h of document.querySelectorAll('main :is(h1,h2,h3,h4,h5,h6)')) {
              const next=Number(h.tagName.slice(1));
              if(next>previous+1) issues.push('Heading jump to '+h.tagName+' '+h.innerText.slice(0,40))
              previous=next
            }
            for(const el of document.querySelectorAll('img:not([alt]), button, a[href], input:not([type=hidden]), textarea, select')) {
              if(!el.getClientRects().length || el.getAttribute('aria-hidden')==='true') continue
              if(el.tagName==='IMG') issues.push('Missing image alt attribute')
              else if(!(el.labels?.length || el.innerText.trim() || el.querySelector('img[alt]:not([alt=""])')
                      || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')))
                 issues.push('Unlabelled '+el.tagName+' '+el.className)
              if(el.id && el.hasAttribute('aria-describedby')) {
                for(const id of el.getAttribute('aria-describedby').split(' ')) {
                  if(!document.getElementById(id)) issues.push('Missing field description '+id)
                }
              }
            }
            return issues
        }""")
        self.case('Structure', f'Navigate {path} using landmarks and headings',
                  'Main, navigation and footer present, one H1, no skipped heading levels or visibly nameless controls',
                  not issues, ', '.join(issues[:6]) or 'Structure and label checks passed')
        widths = {}
        for width in WIDTHS:
            p.set_viewport_size({'width': width, 'height': 850})
            widths[width] = p.evaluate("Math.max(0, document.documentElement.scrollWidth-window.innerWidth)")
        self.case('Responsive layout', f'Read {path} from narrow phone to desktop',
                  'No horizontal page overflow at tested widths',
                  max(widths.values()) == 0,
                  'Extra pixels by width · ' + ', '.join(f'{w}→{extra}' for w, extra in widths.items()))
        targets = p.locator('a[href]').evaluate_all("""aa=>aa.map(a=>[a.pathname,a.hash,a.origin])""")
        self.links.update((target, fragment) for target, fragment, origin in targets if origin == self.origin)
        self.ids[path] = set(p.locator('[id]').evaluate_all('els=>els.map(e=>e.id)'))

    def catalogue(self):
        p = self.page
        self.open('/blog')
        self.posts = list(dict.fromkeys(p.locator('main a[href^="/blog/"]').evaluate_all(
            'aa=>aa.map(a=>a.pathname)')))
        self.case('Editorial', 'Find a choice of AI articles', 'Multiple accessible articles from the blog',
                  len(self.posts) >= 3, f'{len(self.posts)} article links')
        self.links = set()
        self.ids = {}
        for path in [*PUBLIC, *self.posts]:
            self.group('Inspect ' + path, self.route, path)
        broken = []
        for target, fragment in sorted(self.links):
            if fragment and target in self.ids and fragment[1:] not in self.ids[target]:
                broken.append(target + fragment)
            if target not in self.ids and p.request.get(target).status >= 400:
                broken.append(target)
        self.case('Navigation', 'Follow the internal link graph',
                  'Internal destinations and page anchors resolve', not broken,
                  f'{len(self.links)} unique destinations · missing {broken}')
        self.case('Privacy', 'Browse public pages without third-party scripts',
                  'Browser assets and scripts load locally', not self.offsite,
                  f'Observed external hosts {sorted(self.offsite)}')
        self.case('Privacy', 'Read before signing in', 'No cookies or browser storage on a fresh public visit',
                  not p.context.cookies() and not p.evaluate('localStorage.length+sessionStorage.length'),
                  f"{len(p.context.cookies())} cookies, {p.evaluate('localStorage.length+sessionStorage.length')} stored entries")

    def keyboard(self):
        p = self.page
        self.open('/')
        p.keyboard.press('Tab')
        skip = p.evaluate("document.activeElement.getAttribute('href')")
        if skip and skip.startswith('#'):
            p.keyboard.press('Enter')
        self.case('Keyboard', 'Bypass the site navigation using Tab and Enter',
                  'First focus moves to a skip link and activation focuses the main content',
                  skip and skip.startswith('#') and focus(p) == 'MAIN', f'{skip} → {focus(p)}')
        for index, name in enumerate(('Services','Industries')):
            self.open('/')
            trigger = p.locator('.navgroup button').nth(index)
            trigger.focus()
            p.keyboard.press('Enter')
            p.keyboard.press('Tab')
            link = p.evaluate("document.activeElement.getAttribute('href')")
            self.case('Keyboard', 'Explore ' + name + ' without a mouse',
                      'Enter opens the menu and Tab reaches its first destination',
                      trigger.get_attribute('aria-expanded') == 'true' and link in (SERVICES + INDUSTRIES),
                      f'Focused {link}')
            p.keyboard.press('Escape')
            self.case('Keyboard', 'Dismiss ' + name + ' without losing your place',
                      'Escape closes the menu and returns focus to the trigger',
                      trigger.get_attribute('aria-expanded') == 'false' and trigger.evaluate('b=>document.activeElement===b'),
                      f'Focus on {p.evaluate("document.activeElement.innerText.slice(0,45)")}')
        self.open('/', 360)
        toggle = p.locator('button.hamburger')
        toggle.focus()
        p.keyboard.press('Enter')
        p.keyboard.press('Tab')
        self.case('Keyboard', 'Navigate the phone menu with a keyboard',
                  'Menu stays open and focus is within its navigation after Tab',
                  p.locator('header nav').is_visible() and p.evaluate('!!document.activeElement.closest("header nav")'),
                  f'Focus on {p.evaluate("document.activeElement.innerText.slice(0,50)")}')
        p.keyboard.press('Escape')
        self.case('Keyboard', 'Dismiss the phone menu',
                  'Navigation closes and focus returns to menu control',
                  not p.locator('header nav').is_visible() and toggle.evaluate('b=>document.activeElement===b'),
                  f'Menu open {p.locator("header nav").is_visible()} · trigger focused {toggle.evaluate("b=>document.activeElement===b")}')
        self.open('/', 390)
        toggle.click()
        p.locator('header nav a[href="/#pricing"]').click()
        self.case('Navigation', 'Jump straight to costs from the phone menu',
                  'Menu collapses and the price section clears the fixed header',
                  not p.locator('header nav').is_visible() and p.evaluate(
                      "document.querySelector('#pricing h2').getBoundingClientRect().top>=document.querySelector('header').getBoundingClientRect().bottom && document.querySelector('#pricing h2').getBoundingClientRect().top<innerHeight"),
                  f'Address {urlparse(p.url).fragment} · heading top {round(p.locator("#pricing h2").bounding_box()["y"])}px')
        self.open('/not-a-page')
        status = p.request.get('/not-a-page').status
        p.locator('main a[href="/"]').first.click()
        self.case('Recovery', 'Recover from a mistyped link',
                  'Missing page sends real HTTP 404 and offers a working route home',
                  status == 404 and p.url == self.origin + '/', f'{status} → {urlparse(p.url).path}')

    def explore(self):
        p = self.page
        self.open('/')
        first = p.locator('.sculpture').get_attribute('src')
        slides = []
        for demo in ("delivery", "job", "order"):
            galleryLink = p.locator(".gallery figcaption a").get_attribute("href")
            self.case("Discovery", "Start the corresponding " + demo + " demo from the gallery",
                      "Link selects the pictured job", galleryLink == "/demo?example=" + demo, galleryLink)
            click(p, 'Next example')
            image = p.locator('.sculpture')
            image.evaluate('img=>img.decode()')
            slides.append(image.get_attribute('src'))
        self.case('Discovery', 'Explore the visual examples',
                  'Three distinct images load and wrap to the start', len(set(slides)) == 3 and slides[-1] == first, str(slides))
        click(p, 'Previous example')
        self.case('Discovery', 'Go back from the first visual', 'Previous wraps to the last image',
                  p.locator('.sculpture').get_attribute('src') == slides[-2], p.locator('.sculpture').get_attribute('src'))
        for i, url in enumerate(SERVICES):
            button = p.locator('#services button').nth(i)
            if button.get_attribute('aria-expanded') != 'true':
                button.click()
            dest = p.locator('#services .explain a').get_attribute('href')
            self.case('Service choice', 'Inspect ' + text(button), 'Only this explanation opens and the example matches the choice',
                      p.locator('#services .explain:visible').count() == 1 and dest == url, dest)
        for i, url in enumerate(INDUSTRIES):
            button = p.locator('#industries .picks button').nth(i)
            button.click()
            dest = p.locator('#industries .sector-art a').get_attribute('href')
            self.case('Industry choice', 'Explore ' + text(button), 'Example and active state follow the chosen sector',
                      p.locator('#industries [aria-pressed=true]').count() == 1 and dest == url, dest)
        questions = p.locator('#faq details')
        self.case('Trust', 'Check the FAQ covers common buying questions',
                  'At least pricing, ownership, timing and data are addressed', questions.count() >= 4
                  and all(re.search(q, text(p.locator('#faq')), re.I) for q in ['cost|price|pay', 'own', 'long|time', 'data|privacy']),
                  f'{questions.count()} topics')
        for q in questions.all():
            summary = q.locator('summary')
            summary.focus()
            p.keyboard.press('Enter')
            answer = q.locator('p')
            readable = answer.is_visible() and len(text(answer)) > 25
            p.keyboard.press('Enter')
            self.case('Trust', text(summary), 'Keyboard can reveal and close a substantive answer',
                      readable and not answer.is_visible(), f'Answer {len(answer.text_content())} characters · collapsed {not answer.is_visible()}')

    def pricing(self):
        p = self.page
        self.open('/')
        settings = p.request.get('/api/settings').json()
        plans = p.locator('#pricing article')
        words = text(p.locator('#pricing'))
        self.case('Price clarity', 'Check VAT and recurring charges', 'Tax and third-party charges visible before contact',
                  bool(re.search('VAT', words) and re.search('licence|hosting|third.party|monthly|running costs', words, re.I)),
                  words[-220:])
        choices = []
        for index, key in enumerate(('reviewPrice', 'automationPrice', 'softwarePrice')):
            plan = plans.nth(index)
            label = text(plan.locator('h3'))
            fee = '€' + format(int(settings[key]), ',')
            price = text(plan.locator('.price'))
            self.case('Price clarity', 'Check the advertised cost for ' + label,
                      'Published fee matches team settings and variable fees say “from”',
                      fee in price and (index == 0 or 'from' in price.lower()), price)
            choices.append((label, plan.locator('a[href^="/book"]').first.get_attribute('href')))
        for label, href in choices:
            self.open(href)
            p.locator('.slots button').first.click()
            prefill = p.locator('[name=service]').input_value()
            self.case('Conversion', 'Continue from ' + label, 'Correct topic carried across to the booking',
                      prefill == label == parse_qs(urlparse(href).query).get('service', [None])[0], prefill)
        for path in [*SERVICES, *INDUSTRIES]:
            self.open(path)
            title = p.locator('.scene-copy .label').text_content().strip()
            href = p.locator('main a[href^="/book?"]').first.get_attribute('href')
            topic = parse_qs(urlparse(href).query).get('service', [None])[0]
            self.case('Conversion', 'Request a call from ' + path,
                      'The topic matches the page the visitor was reading', topic == title, f'{title} → {topic}')

    def message(self):
        p = self.page
        self.open('/contact', 390)
        required = sorted(p.locator('form :required').evaluate_all("aa=>aa.map(a=>a.name)"))
        self.case('Enquiry', 'Ask a question before agreeing a budget or phone call',
                  'Only name, email, message and consent required',
                  required == ['consent','email','message','name'], ', '.join(required))
        self.case('Enquiry', 'Choose what else to disclose',
                  'Budget and phone are hidden at first and consent is unticked',
                  not p.locator('[name=budget]').is_visible() and not p.locator('[name=phone]').is_visible()
                  and not p.locator('[name=consent]').is_checked(), 'Initial form state inspected')
        form = text(p.locator('.sheet')).lower()
        notice = p.locator('.sheet a[href="/privacy"]')
        self.case('Trust', 'Know how a reply will arrive before submitting',
                  'Private link instructions, automatic email limitation, sensitive detail warning and privacy link',
                  'private link' in form and 'automatic email' in form and 'confidential' in form and notice.is_visible(),
                  'Privacy notice and surrounding copy checked')
        click(p, 'Send message')
        ready(p)
        invalid = p.locator('[aria-invalid=true]').evaluate_all("""fields=>fields.map(f=>[
            f.name,!!document.getElementById(f.getAttribute('aria-describedby'))?.innerText
        ])""")
        self.case('Recovery', 'Submit an empty form',
                  'All four errors have programmatic hints and focus moves to the first',
                  len(invalid) == 4 and all(pair[1] for pair in invalid) and focus(p) == 'name',
                  f'{len(invalid)} described errors · focused {focus(p)}')
        p.locator('[name=name]').fill('Seán Ó Dálaigh')
        p.locator('[name=email]').fill('missing-address')
        p.locator('[name=message]').fill('Can we match dockets without retyping the reference?')
        click(p, 'Send message')
        ready(p)
        self.case('Recovery', 'Correct an invalid email',
                  'Email receives focus and the typed question remains available',
                  focus(p) == 'email' and 'match dockets' in p.locator('[name=message]').input_value(),
                  f'Focused {focus(p)}')
        p.locator('[name=email]').fill('purchase+trial@example.com')
        click(p, 'Send message')
        ready(p)
        self.case('Privacy', 'Withhold consent', 'There is a specific consent validation message',
                  focus(p) == 'consent' and p.locator('#help-consent').is_visible(),
                  f'Focused {focus(p)}')
        p.locator('.sheet summary').click()
        p.locator('[name=phone]').fill('12')
        p.locator('[name=company]').fill('Example warehouse')
        p.locator('.sheet summary').click()
        click(p, 'Send message')
        ready(p)
        self.case('Recovery', 'Correct a hidden optional field',
                  'Invalid telephone is revealed and focused even after closing the optional section',
                  p.locator('[name=phone]').is_visible() and focus(p) == 'phone', f'Focused {focus(p)}')
        p.locator('[name=phone]').fill('+353 (0)1 555 1010')
        p.locator('[name=consent]').check()
        p.locator('.contact-intro a[href^="/book"]').click()
        p.locator('.slots button').first.click()
        self.case('Retention', 'Change an enquiry to a call mid-draft',
                  'Name, business, email and message survive. Consent is requested again.',
                  p.locator('[name=name]').input_value() == 'Seán Ó Dálaigh'
                  and p.locator('[name=company]').input_value() == 'Example warehouse'
                  and p.locator('[name=email]').input_value() == 'purchase+trial@example.com'
                  and 'match dockets' in p.locator('[name=message]').input_value()
                  and not p.locator('[name=consent]').is_checked(), 'Checked four draft fields and consent')
        p.locator('.contact-intro a[href^="/contact"]').click()
        self.case('Retention', 'Switch back to a written question',
                  'Message and accented Irish name still present, telephone optional again',
                  'dockets' in p.locator('[name=message]').input_value()
                  and p.locator('[name=name]').input_value() == 'Seán Ó Dálaigh'
                  and not p.locator('[name=phone]').evaluate('f=>f.required'), 'Checked retained draft and telephone requirement')
        self.case('Privacy', 'Check the draft stays off the address bar and browser storage',
                  'No contact data in query, browser history state or persistent storage',
                  not urlparse(p.url).query and not p.evaluate('history.state || localStorage.length+sessionStorage.length'),
                  'Checked URL, history state and storage')
        p.reload()
        self.case('Privacy', 'Reload the enquiry on a shared device',
                  'No in-app saved draft returns after a fresh load',
                  not p.locator('[name=name]').input_value() and not p.locator('[name=message]').input_value(),
                  'Checked name and message after reload')

    def schedule(self):
        p = self.page
        self.open('/book', 320)
        p.locator('.slots button').first.wait_for()
        intro = text(p.locator('.contact-intro')).lower()
        self.case('Booking', 'Know what to expect before selecting a day',
                  'Free, 30 minutes, by phone and no obligation',
                  'free' in intro and '30' in intro and 'phone' in intro and 'obligation' in intro, intro)
        first = p.locator('.dates button').first.get_attribute('aria-label')
        times = p.locator('.slots button').all_inner_texts()
        self.case('Booking', 'Book from another time zone',
                  'Irish time on the page even with the browser set to Los Angeles',
                  'Irish time' in text(p.locator('.sheet')) and '09:00' in times and '16:30' in times,
                  f'{first} · {times[0]} to {times[-1]}')
        self.case('Booking', 'Choose a time around lunch', 'Thirty-minute start times outside the lunch hour',
                  all(re.fullmatch(r'(?:09|1[012456]):(?:00|30)', s) for s in times), ', '.join(times))
        dates = []
        pages = 0
        while pages < 8:
            dates.extend(p.locator('.dates button').evaluate_all("aa=>aa.map(a=>a.getAttribute('aria-label'))"))
            pages += 1
            if p.get_by_role('button', name='Later dates').is_disabled():
                break
            click(p, 'Later dates')
        self.case('Booking', 'Page through all forthcoming dates',
                  'Dates have full accessible names and never repeat. No weekend is offered.',
                  pages > 1 and len(dates) == len(set(dates))
                  and all(d and re.search(r'20[0-9][0-9]', d) and 'Saturday' not in d and 'Sunday' not in d for d in dates),
                  f'{pages} groups · {len(dates)} dates')
        for _ in range(pages - 1):
            click(p, 'Earlier dates')
        self.case('Booking', 'Return to the first available date',
                  'Earlier navigation stops at the original date',
                  p.get_by_role('button', name='Earlier dates').is_disabled()
                  and p.locator('.dates button').first.get_attribute('aria-label') == first, first)
        target = p.locator('.dates button').nth(1)
        chosen = target.get_attribute('aria-label')
        target.click()
        p.get_by_role('button', name='14:00', exact=True).click()
        self.case('Booking', 'Confirm which slot was chosen before supplying details',
                  'Chosen date, appointment time, timezone and step number appear in step two',
                  all(s in text(p.locator('.sheet')) for s in (chosen, '14:00','Irish time','2 of 2')),
                  text(p.locator('.chosen')))
        p.locator('[name=name]').fill('Máire Ní Chonaill')
        p.locator('[name=email]').fill('buyer@example.com')
        p.locator('[name=message]').fill('We type our delivery details twice.')
        p.locator('[name=consent]').check()
        click(p, 'Confirm booking')
        ready(p)
        self.case('Booking', 'Try to book without a call-back number',
                  'Telephone field required and focused',
                  focus(p) == 'phone' and p.locator('#help-phone').is_visible(), f'Focused {focus(p)}')
        p.locator('[name=phone]').fill('+353 1 555 0100')
        click(p, 'Change time')
        p.locator('.slots button').first.wait_for()
        self.case('Recovery', 'Review the appointment date before confirming',
                  'Time picker reopens at the selected day',
                  p.locator('.dates button[aria-pressed=true]').get_attribute('aria-label') == chosen, chosen)
        p.get_by_role('button', name='15:00', exact=True).click()
        self.case('Recovery', 'Change a call time without retyping details',
                  'New time and existing phone number retained',
                  '15:00' in text(p.locator('.chosen')) and p.locator('[name=phone]').input_value() == '+353 1 555 0100',
                  text(p.locator('.chosen')))
        p.route('**/api/enquiries', lambda r: r.fulfill(status=409, json={'error': 'This time is taken.'}), times=1)
        click(p, 'Confirm booking')
        p.locator('.slots button').first.wait_for()
        alert = text(p.locator('.sheet [role=alert]'))
        p.locator('.slots button').first.click()
        self.case('Recovery', 'Another business books the same time first',
                  'Simulated HTTP 409 leads back to time selection and preserves the draft',
                  'taken' in alert and p.locator('[name=name]').input_value() == 'Máire Ní Chonaill',
                  alert)
        self.case('Responsive layout', 'Complete step two on a 320px phone',
                  'No horizontal page overflow while editing a booking',
                  p.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Checked 320px form')

    def faults(self):
        p = self.page
        p.route('**/api/slots', lambda r:r.fulfill(status=200, json={'slots': []}), times=1)
        self.open('/book')
        fallback = p.locator('.sheet a[href^="/contact"]')
        fallback.wait_for()
        self.case('Recovery', 'Find another route when the diary is full',
                  'A message link appears instead of an empty calendar', fallback.is_visible(), text(fallback))
        p.route('**/api/slots', lambda r:r.fulfill(status=503, json={}), times=1)
        self.open('/book')
        click(p, 'Try again')
        p.locator('.slots button').first.wait_for()
        self.case('Recovery', 'Reload a calendar after a temporary outage',
                  'A retry displays available times after HTTP 503',
                  p.locator('.slots button').count() > 0, f"{p.locator('.slots button').count()} start times")
        self.open('/contact')
        p.locator('[name=name]').fill('Test retry')
        p.locator('[name=email]').fill('retry@example.com')
        p.locator('[name=message]').fill('Can I ask about a quote?')
        p.locator('[name=consent]').check()
        attempts = []
        def lost_connection(route):
            attempts.append(route.request.headers.get('idempotency-key'))
            if len(attempts) == 1:
                result = route.fetch()
                attempts.append(result.json()['id'])
                route.abort()
            else:
                route.continue_()
        p.route('**/api/enquiries', lost_connection, times=2)
        click(p, 'Send message')
        alert = text(p.locator('.sheet [role=alert]'))
        self.case('Recovery', 'Lose the response after a message reaches the server',
                  'On-screen recovery guidance and unchanged message', 'again' in alert
                  and 'quote' in p.locator('[name=message]').input_value(), 'Loss after a real local database write')
        click(p, 'Send message')
        receipt = text(p.locator('.receipt .label'))
        self.case('Reliability', 'Retry an identical message after a lost response',
                  'Browser reuses the request key and receives the original enquiry number',
                  attempts[0] and attempts[0] == attempts[-1] and str(attempts[1]) in receipt,
                  f'Original #{attempts[1]} · retry {receipt}')
        self.case('Trust', 'Receive a private reply link',
                  'Receipt explains possession risk, lack of email and how to continue',
                  all(s in text(p.locator('.receipt')).lower() for s in ('anyone','private','email'))
                  and p.locator('.receipt a[href^="/client#"]').is_visible(), 'Checked link and receipt copy')
        p.reload()
        p.locator('.p-client .p-messages').wait_for()
        self.case('Retention', 'Return to the conversation after refresh',
                  'Original message appears on the private page',
                  'quote' in text(p.locator('.p-client .p-messages')), 'Checked client message after receipt reload')

    def demos(self):
        p = self.page
        self.open('/')
        p.locator('.pitch a[href="/demo?example=delivery"]').click()
        disclaimer = text(p.locator('.lab')).lower()
        self.case('Demo', 'Try an example without handing over business information',
                  'From homepage to demo in one click, with fictional records clearly identified',
                  urlparse(p.url).path == '/demo' and 'fictional' in disclaimer and 'nothing is sent' in disclaimer
                  and not p.locator('.lab form').count(), 'Checked homepage entry, disclosure and access')
        for slug, label, reference, risk, draft, output in (
            ('delivery', 'Delivery docket', 'PO–4826', 'short', '€450', '€90'),
            ('job', 'Job sheet', 'J–225', 'paid', '€155', '€80'),
            ('order', 'Order email', 'decaf', 'missing', '€108', '€432'),
        ):
            self.open('/demo?example=' + slug, 390)
            self.case('Demo', 'Open a shared ' + label.lower() + ' example',
                      'Correct tab and document on a small screen',
                      text(p.locator('.lab-tabs [aria-pressed=true]')) == label and
                      reference in text(p.locator('.slip')), text(p.locator('.slip-title')))
            action = p.locator('.lab-choices button').first
            action.focus()
            p.keyboard.press('Enter')
            ready(p)
            issue = text(p.locator('.decision h2'))
            self.case('Demo', label + ' · identify the problem',
                      'A specific issue and two choices are keyboard reachable. No automatic decision.',
                      risk in issue.lower() and p.locator('.lab-choices button').count() == 2 and
                      p.locator('.decision').evaluate('el=>el===document.activeElement'), issue)
            p.locator('.lab-choices button').nth(1).click()
            self.case('Demo', label + ' · defer to a colleague',
                      'Holding the item leaves the sample intact',
                      'hold' in text(p.locator('.decision h2')).lower() and reference in text(p.locator('.slip')),
                      text(p.locator('.decision p').first))
            click(p, 'Change my decision')
            action.click()
            receipt = text(p.locator('.slip'))
            self.case('Demo', label + ' · preview the correction',
                      f'Reviewable draft shows {draft} and {output}',
                      draft in receipt and output in receipt and 'approval' in receipt.lower(),
                      receipt[:235])
            self.case('Responsive layout', label + ' · read the draft on a phone',
                      'Draft does not widen the page', p.evaluate('document.documentElement.scrollWidth <= innerWidth'),
                      f"{p.evaluate('document.documentElement.scrollWidth')}px on a 390px viewport")
            click(p, 'Start again')
            self.case('Demo', label + ' · restart the example',
                      'Original sample and first step return',
                      reference in text(p.locator('.slip')) and 'step 1' in text(p.locator('.decision')).lower(),
                      text(p.locator('.decision h2')))
        click(p, 'Job sheet')
        p.locator('.lab-choices button').first.click()
        click(p, 'Delivery docket')
        self.case('Demo', 'Change task while checking another job',
                  'A new task clears the previous decision', 'step 1' in text(p.locator('.decision')).lower()
                  and 'PO–4826' in text(p.locator('.slip')), text(p.locator('.decision h2')))
        self.open('/demo?example=unknown')
        self.case('Recovery', 'Follow an outdated example link',
                  'A working sample loads as fallback', bool(p.locator('.lab-choices button').count()),
                  text(p.locator('.slip-title')))

    def payback(self):
        p = self.page
        self.open('/demo', 390)
        calls = []
        def record(request):
            if '/api/' in request.url:
                calls.append(request.method)
        p.on('request', record)
        inputs = p.locator('#calculator input').all()
        def numbers():
            return [text(dd) for dd in p.locator('.estimate-data dd').all()]
        self.case('Commercial assumptions', 'Check the base case independently',
                  '60 × 4 × 46 ÷ 60 = 184 hours, €5,520 gross, €720 annual fee, €4,800 net, €2,850 after setup and 4.9 months',
                  text(p.locator('.estimate-data strong')) == '184 hours'
                  and numbers() == ['€5,520','€720','€4,800','€2,850','4.9 months'], str(numbers()))
        p.locator('#calculator summary').click()
        workings = text(p.locator('#calculator details')).lower()
        self.case('Commercial assumptions', 'Inspect the calculation before relying on it',
                  'Working, software cost and VAT exclusions are explained',
                  all(k in workings for k in ('weeks','software','vat','exclude')), workings[:205])
        inputs[1].fill('0')
        self.case('Commercial assumptions', 'Try a project that saves no time',
                  'Negative value yields no payback', numbers()[-1].lower() == 'no payback', str(numbers()))
        inputs[1].fill('4')
        inputs[4].fill('460')
        self.case('Commercial assumptions', 'Try ongoing fees equal to the full annual benefit',
                  'Zero annual net value yields no payback', numbers()[-1].lower() == 'no payback', str(numbers()))
        for i, bad in enumerate(('0', '1.2', '-1', '53', '')):
            click(p, 'Reset figures')
            inputs[i].fill(bad)
            self.case('Calculator validation', 'Enter ' + (bad or 'an empty value') + ' for ' + text(inputs[i].locator('..')).split('Enter')[0].strip(),
                      'Field flagged and incomplete payback result hidden',
                      inputs[i].get_attribute('aria-invalid') == 'true' and len(numbers()) == 0,
                      text(p.locator('.estimate-data')))
        for i, value in enumerate(('30', '2.5', '20', '48', '10')):
            inputs[i].fill(value)
        self.case('Commercial assumptions', 'Enter a second, lower-volume business case',
                  '60 hours × €20 less €120 costs = €1,080, −€870 after setup and 21.7 months',
                  text(p.locator('.estimate-data strong')) == '60 hours' and
                  numbers() == ['€1,200','€120','€1,080','-€870','21.7 months'], str(numbers()))
        self.case('Privacy', 'Use private cost figures without submitting them',
                  'No API request, storage or address-bar parameters',
                  not calls and not urlparse(p.url).query and not p.evaluate('localStorage.length+sessionStorage.length'),
                  f'Observed {len(calls)} API requests while editing')
        p.remove_listener('request', record)
        p.evaluate('window.print=()=>window.printCalled=true')
        click(p, 'Print estimate')
        self.case('Retention', 'Prepare an estimate for a colleague',
                  'Print control invokes the browser print command', p.evaluate('window.printCalled===true'),
                  'Intercepted print request. Physical printing is outside the test.')
        click(p, 'Reset figures')
        self.case('Recovery', 'Return to the worked assumptions',
                  'All five sample values restored', [x.input_value() for x in inputs] == ['60','4','30','46','60'],
                  str([x.input_value() for x in inputs]))
        p.locator('#calculator a[href^="/contact"]').click()
        self.case('Conversion', 'Discuss an estimate without another explanation',
                  'Enquiry opens with the automation topic selected and no monetary inputs in the URL',
                  p.locator('[name=service]').input_value() == 'Task automation' and
                  parse_qs(urlparse(p.url).query) == {'service':['Task automation']}, urlparse(p.url).query)

    def credentials(self):
        p = self.page
        self.open('/privacy')
        words = text(p.locator('main')).lower()
        self.case('Trust', 'Check how an enquiry will be handled',
                  'Personal data handling, retention, rights and Irish regulator are explained',
                  all(k in words for k in ['private link','access','months','data protection commission']),
                  'Reviewed key notice terms. Legal approval is separate.')
        footer = text(p.locator('footer')).lower()
        self.case('Trust', 'Inspect the footer before business details are supplied',
                  'Unfilled telephone, email and VAT values do not produce invented contact links or placeholders',
                  not p.locator('footer a[href^="mailto:"],footer a[href^="tel:"]').count()
                  and not re.search('undefined|null|placeholder|registered in ireland',footer), 'Checked initial footer values')
        for path in ['/admin', '/client']:
            response = self.open(path)
            self.case('Privacy', f'Check search indexing of {path}',
                      'Private workspace excluded from search results. No caching.',
                      'noindex' in response.headers.get('x-robots-tag','') and
                      'no-store' in response.headers.get('cache-control',''), response.headers.get('x-robots-tag'))
        # Wait for the lazy portal to mount before interacting with the URL
        # fragment. Loading /client without a token must never show a thread.
        p.locator('.p-client h1').wait_for()
        self.case('Privacy', 'Open the client area without a saved link',
                  'Instructions for retrieving the link, no client details',
                  'private link' in text(p.locator('.p-client h1')).lower() and not p.locator('.p-messages').count(),
                  text(p.locator('.p-client h1')))
        p.evaluate("window.location.hash='wrong'")
        p.locator('.p-empty').filter(has_text='Could not open').wait_for()
        self.case('Privacy', 'Open an incorrect conversation link',
                  'Access fails without showing any private message',
                  not p.locator('.p-messages').count(), text(p.locator('.p-empty'))[:200])

    def company(self, password):
        # Use the API on a separate cookie jar. The public browser stays anonymous.
        admin = self.browser.new_context(base_url=self.origin)
        try:
            api = admin.request
            if api.post('/api/admin/login', data={'password':password}).status != 200:
                raise RuntimeError('Test authentication unavailable')
            changes = {'legalName':'Example Test Limited','registrationNumber':'123456',
                       'address':'1 Example Square, Cork', 'vatNumber':'IE0000000X',
                       'phone':'+353 1 555 0100', 'email':'examples@example.com',
                       'automationPrice':'2400'}
            if api.patch('/api/admin/settings', data=changes).status != 200:
                raise RuntimeError('Sample changes could not be published')
            p = self.page
            self.open('/contact', 320)
            self.case('Trust', 'Reach a published telephone number and email on mobile',
                      'Public contact page links to the team details exactly',
                      p.locator('main a[href="mailto:examples@example.com"]').is_visible()
                      and p.locator('main a[href="tel:+353 1 555 0100"]').is_visible(),
                      'Checked clickable mail and telephone targets with synthetic details')
            self.open('/privacy')
            legal = ['Example Test Limited','123456','1 Example Square, Cork','IE0000000X']
            self.case('Trust', 'Identify the business on the privacy notice and footer',
                      'Example entity, registration number, address and VAT number appear in both places',
                      all(t in text(p.locator('main')) and t in text(p.locator('footer')) for t in legal),
                      'Checked four published fields in each location')
            self.open('/')
            fee = text(p.locator('#pricing .price').nth(1))
            self.open('/demo')
            value = text(p.locator('.estimate-data dd').last)
            self.case('Price clarity', 'Review a quote after the team updates its prices',
                      '€2,400 in pricing and calculator, with €2,400 ÷ €400 = 6 months',
                      '€2,400' in fee and '€2,400' in text(p.locator('.estimate')) and value == '6 months',
                      f'{fee} · {value}')
        finally:
            admin.close()

    def editorial(self):
        from xml.etree import ElementTree
        p = self.page
        self.open('/', 390)
        featured = p.locator('.journal a[href^="/blog/"]')
        self.case('Editorial', 'Discover articles on the home page',
                  'At least one story links directly into the blog', featured.count() > 0,
                  f'{featured.count()} stories featured')
        self.open('/blog', 390)
        search = p.get_by_role('searchbox', name='Search articles')
        search.fill('  Docket  ')
        results = p.locator('main a[href^="/blog/"]')
        self.case('Editorial', 'Search for a familiar term with mixed case and spaces',
                  'Only matching articles remain and the count is announced',
                  results.count() >= 1 and all('docket' in text(a).lower() for a in results.all())
                  and str(results.count()) in text(p.locator('.story-count')),
                  text(p.locator('.story-count')))
        search.fill('unlikely-query-uat-93081')
        self.case('Recovery', 'Search for a topic with no article yet',
                  'Empty state with a clear way to recover', not results.count() and
                  p.get_by_role('button', name='Show all articles').is_visible(), text(p.locator('.story-empty')))
        click(p, 'Show all articles')
        self.case('Recovery', 'Restore the entire collection',
                  'Clear the search and restore all initial results',
                  not search.input_value() and len(self.posts) == results.count(), f'{results.count()} results')
        search.fill('Data protection')
        self.case('Editorial', 'Search by subject instead of article title',
                  'An inbox safety article is discoverable by category',
                  p.locator('a[href="/blog/ai-inbox-permissions"]').count() > 0, text(p.locator('.story-count')))
        click(p, 'Clear search')
        feed = p.request.get('/feed.xml')
        channel = ElementTree.fromstring(feed.text()).find('channel')
        urls = [urlparse(item.findtext('link')).path for item in channel.findall('item')]
        self.case('Retention', 'Follow the RSS feed with a reader',
                  'Valid XML includes the same live links and order as the website',
                  feed.status == 200 and urls == self.posts and channel.findtext('language') == 'en-IE',
                  f'{len(urls)} entries · {channel.findtext("language")}')
        for index, path in enumerate(self.posts):
            self.open(path)
            body = p.locator('.story-body')
            sources = body.locator('.sources a').all()
            byline = text(p.locator('article .story-meta'))
            self.case('Editorial trust', 'Check authorship and source attribution for ' + path,
                      'Visible publication date, publisher, reading time and named HTTPS references',
                      bool(sources) and 'Foldline' in byline and 'min read' in byline
                      and p.locator('article time[datetime]').count() == 1
                      and all(a.get_attribute('href').startswith('https://') and text(a)
                              and 'noopener' in a.get_attribute('rel') for a in sources),
                      f'{byline} · {len(sources)} linked references')
            self.case('Editorial usefulness', 'Use the advice in ' + path,
                      'At least two sections, 150 words, an action to try and a link into the demo',
                      body.locator('section').count() >= 2 and len(text(body).split()) >= 150
                      and body.locator('aside a[href^="/demo"]').is_visible(),
                      f'{body.locator("section").count()} sections · {len(text(body).split())} words including supporting text')
            self.case('Retention', 'Find another story from ' + path,
                      'Next article continues through the collection and wraps to the newest article',
                      body.locator('.story-next').get_attribute('href') == self.posts[(index+1) % len(self.posts)],
                      body.locator('.story-next').get_attribute('href'))
        p.evaluate("""() => Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true})""")
        click(p, 'Copy article link')
        link = p.get_by_label('Article address')
        self.case('Recovery', 'Share an article with clipboard access disabled',
                  'A selectable article URL appears', link.input_value() == p.url and
                  link.evaluate('el=>el.readOnly'), 'Checked read-only URL fallback')
        self.case('Conversion', 'Continue from an article to a conversation',
                  'The story offers a direct route to the contact form',
                  p.locator('.story-body a[href="/contact"]').is_visible(), 'Checked article call to action')

    def run(self, password):
        for label, fn in [
            ('Catalogue and structure', self.catalogue),
            ('Keyboard journeys', self.keyboard),
            ('Services and questions', self.explore),
            ('Choosing an offer', self.pricing),
            ('Trying sample work', self.demos),
            ('Checking financial assumptions', self.payback),
            ('Reading the blog', self.editorial),
            ('Requesting a reply', self.message),
            ('Selecting a call', self.schedule),
            ('Handling booking and network problems', self.faults),
            ('Privacy boundaries', self.credentials),
            ('Publishing business details', lambda: self.company(password))
        ]:
            print(label, flush=True)
            self.group(label, fn)
        self.case('Reliability', 'Complete the suite without uncaught JavaScript errors',
                  'No page errors', not self.errors,
                  f'{len(self.errors)} page errors. ' + ' '.join(self.errors[:3]))
        passed = sum(c['status'] == 'pass' for c in self.cases)
        summary = {'total': len(self.cases), 'passed': passed, 'failed': len(self.cases)-passed}
        return {
            'generatedAt': datetime.now(timezone.utc).isoformat(),
            'browser': 'Chromium ' + self.browser.version,
            'scope': 'Automated customer journeys using a temporary local database, synthetic records, '
                     'a Los Angeles browser clock and reduced motion. Viewport widths in pixels: '
                     + ', '.join(map(str, WIDTHS)) + '. External sites, mail delivery, real customers, '
                     'assistive technology and physical printing are outside this run.',
            'summary': summary,
            'cases': self.cases,
        }


def main():
    if not (ROOT / 'dist/index.html').exists() or not (ROOT / 'render/render.js').exists():
        raise SystemExit('Build the website first with npm run build.')
    with tempfile.TemporaryDirectory() as data, sync_playwright() as pw:
        password = secrets.token_urlsafe(24)
        env = dict(os.environ, DATA_DIR=data, ADMIN_PASSWORD=password, HOST='127.0.0.1',
                   PORT='0', PUBLIC_ORIGIN='', TRUST_PROXY_HOPS='0', TEAM_ALERTS='', RESEND_API_KEY='')
        server = subprocess.Popen(['node', 'server.mjs'], cwd=ROOT, env=env, stdout=subprocess.PIPE, text=True)
        try:
            port = int(server.stdout.readline().strip().split()[-1])
            browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
            try:
                result = Audit(browser, f'http://127.0.0.1:{port}').run(password)
                OUT.parent.mkdir(exist_ok=True)
                OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')
                print(result['summary'])
                if result['summary']['failed']:
                    raise SystemExit(1)
            finally:
                browser.close()
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == '__main__':
    main()
