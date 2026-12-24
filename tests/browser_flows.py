"""Uses the website like a visitor and like an admin.
python tests/browser_flows.py            the public site without a server (as on GitHub Pages)
python tests/browser_flows.py --server   also the site with its server on http://localhost:5000
                                         (needs an empty database and ADMIN_EMAIL, ADMIN_DEFAULT_PASSWORD)"""
import json, os, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PAGES = sorted(p.name for p in ROOT.glob('*.html'))
SITE = 'https://club.github.io/lab/'
SERVER = 'http://localhost:5000/'
errors = []


def files(route):
    """Serves the repository as GitHub Pages would"""
    path = route.request.url.split('?')[0].split('#')[0].removeprefix(SITE) or 'index.html'
    f = ROOT / path
    route.fulfill(path=f) if f.is_file() else route.fulfill(status=404, body='not found')


def new_page(browser, width=1280, static=True):
    ctx = browser.new_context(viewport={'width': width, 'height': 800}, accept_downloads=True, reduced_motion='reduce')
    # Fonts and stock photos from other websites are not part of the test
    ctx.route(lambda url: not url.startswith((SITE, SERVER, 'data:', 'blob:')), lambda r: r.abort())
    if static:
        ctx.route(SITE + '**', files)
    page_timeout = 10000
    ctx.set_default_timeout(page_timeout)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(f'{page.url}: {e}'))
    page.on('console', lambda m: 'Failed to load resource' in m.text or m.type != 'error' or errors.append(f'{page.url}: {m.text}'))
    page.on('dialog', lambda d: d.accept())
    return page


def check(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok:
        errors.append(what)


def public_site(browser):
    for width in (375, 1280):
        page = new_page(browser, width)
        for name in PAGES:
            page.goto(SITE + name)
            page.wait_for_load_state('networkidle')
            wide = page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
            text = page.inner_text('body')
            check(wide <= 0 and 'undefined' not in text and '[object' not in text, f'{name} at {width}px')
            links = page.eval_on_selector_all('a[href]', 'els => els.map(a => a.getAttribute("href"))')
            broken = [h for h in links if not h.startswith(('http', '#', 'mailto:')) and not (ROOT / h.split('#')[0].split('?')[0]).is_file()]
            check(not broken, f'{name}: links {broken}')
        page.context.close()

    page = new_page(browser)
    page.goto(SITE)
    page.locator('#ai-projects-container .ai-project-card').first.wait_for()
    for box in ('#ai-projects-container', '#ai-achieve-container'):
        page.locator(box).scroll_into_view_if_needed()
        page.wait_for_timeout(1000)
        check(float(page.eval_on_selector(box + ' > div', 'e => getComputedStyle(e).opacity')) > 0.9, f'home: cards in {box} are visible')

    page.goto(SITE + 'visitors.html')
    page.get_by_text('No visitors listed yet').wait_for()
    check(not page.locator('.ai-vis-featured-section').is_visible(), 'visitors: no invented guest')

    page.goto(SITE + 'achievement.html')
    page.locator('.achieve-card').first.wait_for()
    total = len(json.loads((ROOT / 'assets/achievements.json').read_text()))
    check(page.inner_text('#achieve-count-total') == str(total), 'achievements: all entries')

    page.goto(SITE + 'projects.html')
    page.get_by_role('heading', name='Project Ideas').wait_for()
    page.fill('#ai-proj-search-input', 'yolo')
    page.wait_for_timeout(600)
    check(0 < page.locator('#ai-proj-cards-grid .ai-proj-card').count() < 6, 'projects: search')

    page.goto(SITE + 'login.html')
    page.get_by_text('Member login is not online yet').wait_for()
    check(page.locator('#ai-login-btn').is_disabled(), 'login: button off without a server')
    page.goto(SITE + 'contact.html')
    page.wait_for_timeout(300)
    check(not page.locator('#contact-form').is_visible(), 'contact: no dead form without a server')

    # Manage page without a server: draft, download, and the file works on the site
    page.goto(SITE + 'admin.html#events')
    page.click('#add')
    page.fill('[name=title]', 'Test <b>talk</b>')
    page.fill('[name=date]', '2099-01-05')
    page.click('#editor [type=submit]')
    page.get_by_text('Saved in this browser').wait_for()
    with page.expect_download() as d:
        page.click('#download')
    target = Path(tempfile.mkdtemp()) / 'events.json'
    d.value.save_as(target)
    page.context.route(SITE + 'assets/events.json', lambda r: r.fulfill(path=target))
    page.goto(SITE + 'events.html')
    page.get_by_role('heading', name='Test <b>talk</b>').wait_for()
    check(page.get_by_role('heading', name='Coming up').is_visible(), 'manage: downloaded file shows on the events page')
    page.goto(SITE + 'chat.html')
    check(ask(page, 'Which events are coming up next?', '5 January 2099'), 'chat: knows the event')
    page.context.close()


def ask(page, question, answer):
    page.wait_for_timeout(500)
    page.locator('textarea').first.fill(question)
    page.keyboard.press('Enter')
    try:
        page.get_by_text(answer).first.wait_for(timeout=15000)
        return True
    except Exception:
        return False


def with_server(browser):
    page = new_page(browser, static=False)
    page.goto(SERVER + 'contact.html')
    page.fill('[name=name]', 'Visitor One')
    page.fill('[name=email]', 'visitor@example.com')
    page.fill('[name=message]', 'How can I <i>join</i>?')
    page.click('#contact-form button')
    page.get_by_text('Your message was sent').wait_for()

    # a member account cannot manage the site
    page.goto(SERVER + 'login.html')
    page.click('#ai-login-switch-to-register')
    for field, value in (('name', 'Member One'), ('email', 'member@example.com'), ('password', 'member-pass-1'), ('confirm', 'member-pass-1')):
        page.fill(f'#ai-reg-{field}', value)
    page.check('#ai-reg-terms')
    page.click('#ai-register-btn')
    page.get_by_role('button', name='SIGN IN NOW').click()
    page.fill('#ai-login-password', 'member-pass-1')
    page.click('#ai-login-btn')
    page.locator('#ai-account-logout').wait_for()
    check(not page.locator('#ai-account-manage').is_visible(), 'login: member sees no manage button')
    page.fill('#ai-account-current', 'member-pass-1')
    page.fill('#ai-account-new', 'member-pass-2')
    page.click('#ai-account-password-form button')
    page.get_by_text('Your password is changed').wait_for()
    page.goto(SERVER + 'admin.html')
    page.get_by_text('Only an admin can change the website').wait_for()
    page.goto(SERVER + 'login.html')
    page.locator('#ai-account-logout').click()
    page.locator('#ai-login-btn').wait_for()

    page.goto(SERVER + 'admin.html')
    page.get_by_role('link', name='sign in').click()
    page.fill('#ai-login-email', os.environ['ADMIN_EMAIL'])
    page.fill('#ai-login-password', os.environ['ADMIN_DEFAULT_PASSWORD'])
    page.click('#ai-login-btn')
    page.get_by_text('Signed in as').wait_for()

    page.click('[data-tab=messages]')
    page.get_by_text('How can I <i>join</i>?').wait_for()
    page.select_option('[data-status]', 'replied')
    page.get_by_text('0 new, 1 in total').wait_for()

    entries = {
        'projects': ({'title': 'Real "Project" <b>', 'year': '2026', 'shortDescription': 'Short & clear', 'technologies': 'Python, Flask', 'team': 'Asha - Lead\nRavi'}, 'projects.html'),
        'visitors': ({'name': 'Test Guest', 'role': 'Engineer', 'organization': 'Test Org', 'date': '2026-09-10'}, 'visitors.html'),
        'team': ({'name': 'Test Member', 'role': 'Lead'}, 'team.html'),
        'collaborations': ({'name': 'Test Partner', 'details': 'Joint work'}, 'collaborations.html'),
        'events': ({'title': 'Test Workshop', 'date': '2099-02-01'}, 'workshops.html'),
        'achievements': ({'title': 'Test Prize', 'date': '2026-12-01', 'recipient': 'Asha', 'metric': 'First', 'summary': 'Won it'}, 'achievement.html'),
    }
    for kind, (fields, public) in entries.items():
        page.goto(SERVER + f'admin.html#{kind}')
        page.reload()
        page.click('#add')
        for name, value in fields.items():
            page.fill(f'#editor [name={name}]', value)
        if kind == 'events':
            page.select_option('#editor [name=type]', 'Workshop')
        page.click('#editor [type=submit]')
        page.get_by_text('It is on the website now').wait_for()
        title = fields.get('title') or fields['name']
        page.goto(SERVER + public)
        page.get_by_role('heading', name=title).first.wait_for()
        check(True, f'{kind}: added and shown on {public}')
        if kind == 'projects':
            check([e.get_attribute('data-counter') for e in page.query_selector_all('.ai-proj-stat-num')] == ['1', '1', '2', '2'], 'projects: numbers are counted')
            page.locator('#ai-proj-cards-grid [data-action=view]').first.click()
            page.locator('.ai-proj-member-name', has_text='Ravi').wait_for()
        if kind == 'visitors':
            page.get_by_role('button', name='View Details').first.click()
            page.locator('#ai-vis-modal-name', has_text='Test Guest').wait_for()

        # change and delete
        page.goto(SERVER + f'admin.html#{kind}')
        page.locator('#rows li', has_text=title).get_by_role('button', name='Change').click()
        first = next(iter(fields))
        page.fill(f'#editor [name={first}]', title + ' 2')
        page.click('#editor [type=submit]')
        page.locator('#rows li', has_text=title + ' 2').get_by_role('button', name='Delete').click()
        page.get_by_text('Deleted.').wait_for()
        check(page.locator('#rows li', has_text=title).count() == 0, f'{kind}: changed and deleted')
    page.context.close()


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    public_site(browser)
    if '--server' in sys.argv:
        with_server(browser)
    browser.close()

print(f'\n{len(errors)} problems')
for e in errors:
    print(' -', e)
sys.exit(bool(errors))
