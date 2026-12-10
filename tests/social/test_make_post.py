"""make_post.py word picking and post.json/used.json output, with Playwright, the local
HTTP server and the TTS network call replaced by fakes (no browser, no network)."""
import asyncio
import contextlib
import datetime as real_dt
import io
import json
import os
import shutil
import sys
import tempfile
import types
import unittest
import urllib.request
from unittest import mock

from _load import load_script

# ---- fake playwright -------------------------------------------------------------------------
LOG = {}


class FakePage:
    def __init__(self, viewport=None):
        self.viewport = viewport
        self.init = []

    async def route(self, *a, **k):
        pass

    async def add_init_script(self, s):
        self.init.append(s)
        if s.startswith('window.POST='):
            LOG['cards'].append((self.viewport, json.loads(s[len('window.POST='):])))

    async def goto(self, url):
        LOG['goto'].append(url)

    async def wait_for_function(self, *a, **k):
        pass

    async def wait_for_timeout(self, *a):
        pass

    async def evaluate(self, js):
        return json.loads(json.dumps(LOG['data']))

    async def screenshot(self, path):
        open(path, 'wb').write(b'\x89PNG')

    async def close(self):
        pass

    @property
    def clock(self):
        async def set_fixed_time(t):
            LOG['clock'] = t
        return types.SimpleNamespace(set_fixed_time=set_fixed_time)


class FakeBrowser:
    async def new_page(self, viewport=None):
        return FakePage(viewport)

    async def close(self):
        pass


class FakeP:
    class chromium:
        @staticmethod
        async def launch(*a, **k):
            return FakeBrowser()


class FakeCM:
    async def __aenter__(self):
        return FakeP()

    async def __aexit__(self, *a):
        return False


class DummyServer:
    server_port = 1

    def __init__(self, *a, **k):
        pass

    def serve_forever(self):
        pass


pw = types.ModuleType('playwright')
pw_async = types.ModuleType('playwright.async_api')
pw_async.async_playwright = lambda: FakeCM()
pw.async_api = pw_async
with mock.patch.dict(sys.modules, {'playwright': pw, 'playwright.async_api': pw_async}):
    MP = load_script('make_post.py')

# ---- fake game data -------------------------------------------------------------------------
POOL = {
    'starters': [['cat', 'A pet.', '🐱'], ['dog', 'Woof.', '🐶'], ['duck', 'Quack.', '🦆'], ['egg', 'From hens.', '🥚'],
                 ['cake', 'Birthday.', '🎂'], ['frog', 'Green.', '🐸'], ['goat', 'Beard.', '🐐'], ['hippo', 'Big.', '🦛'],
                 ['mouse', 'Small.', '🐭'], ['sheep', 'Wool.', '🐑'], ['zebra', 'Stripes.', '🦓'], ['lemon', 'Sour.', '🍋']],
    'movers': [['bank', 'Money.', '🏦'], ['bus', 'Ride.', '🚌'], ['hotel', 'Sleep.', '🏨'], ['station', 'Trains.', '🚉'],
               ['cinema', 'Films.', '🎬'], ['hospital', 'Doctors.', '🏥'], ['school', 'Learn.', '🏫'], ['park', 'Play.', '🎡'],
               ['scarf', 'Neck.', '🧣'], ['gloves', 'Hands.', '🧤'], ['boots', 'Feet.', '🥾'], ['penguin', 'Ice bird.', '🐧']],
    'flyers': [['shampoo', 'Wash hair.', '🧴'], ['tent', 'Camping.', '⛺'], ['camel', 'Desert.', '🐫'], ['eagle', 'Flies high.', '🦅'],
               ['octopus', 'Eight arms.', '🐙'], ['planet', 'Mars.', '🪐'], ['fog', 'Cloud.', '🌫️'], ['storm', 'Thunder.', '⛈️'],
               ['tunnel', 'Under.', '🚇'], ['museum', 'Old things.', '🏛️'], ['volcano', 'Fire.', '🌋'], ['insect', 'Six legs.', '🐞'],
               ['Zzqx', 'Not a real word, has no meaning.', '🧪']],
}
NORMAL = {'event': None, 'evName': None, 'evWords': [], 'pool': POOL}
XMAS = {'event': 'xmas', 'evName': 'Giáng sinh', 'evWords': [['Christmas tree', 'Lights and a star.'], ['present', 'A gift.'],
                                                              ['rice cake', 'Not in EV_PIC.'], ['snowman', 'Made of snow.']], 'pool': POOL}
ALL_PICS = {c[2] for lv in POOL.values() for c in lv}


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='social-mp-')
        self.state = os.path.join(self.tmp, 'articles', 'used.json')
        self.out = os.path.join(self.tmp, 'out')

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def run_mp(self, date=None, data=NORMAL, used=None, tts=b'\xff' * 2000, extra=()):
        LOG.clear()
        LOG.update(data=data, cards=[], goto=[], tts=[])
        if used is not None:
            os.makedirs(os.path.dirname(self.state), exist_ok=True)
            json.dump(used, open(self.state, 'w'))

        def urlopen(req, timeout=None):
            LOG['tts'].append(req)
            if isinstance(tts, Exception):
                raise tts
            return io.BytesIO(tts)

        argv = ['make_post.py', '--out', self.out, '--state', self.state, *extra] + (['--date', date] if date else [])
        err = io.StringIO()
        with mock.patch.object(sys, 'argv', argv), mock.patch.object(MP.http.server, 'ThreadingHTTPServer', DummyServer), \
                mock.patch.object(urllib.request, 'urlopen', urlopen), \
                contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(err):
            asyncio.run(MP.main())
        self.stderr = err.getvalue()
        d = date or os.listdir(self.out)[0]
        self.dir = os.path.join(self.out, d, 'word')
        return json.load(open(os.path.join(self.dir, 'post.json'))), json.load(open(self.state))


class Picking(Base):
    def test_level_rotates_by_iso_week(self):
        for date, lv in (('2026-12-10', 'flyers'),    # ISO week 50 -> 50 % 3 = 2
                         ('2026-12-14', 'starters'),  # week 51
                         ('2026-12-21', 'movers'),    # week 52
                         ('2027-01-04', 'movers')):   # week 1 of 2027
            with self.subTest(date=date):
                post, _ = self.run_mp(date)
                self.assertEqual(post['level'], lv)
                self.assertIn(post['word'], [c[0] for c in POOL[lv]])

    def test_deterministic_for_a_date(self):
        a, _ = self.run_mp('2026-12-10')
        os.remove(self.state)
        b, _ = self.run_mp('2026-12-10')
        self.assertEqual((a['word'], a['caption'], a['say'], a['quizPics']), (b['word'], b['caption'], b['say'], b['quizPics']))

    def test_never_picks_word_without_meaning(self):
        flyers_real = [c[0] for c in POOL['flyers'] if c[0] != 'Zzqx']
        used = {w: '2026-12-01' for w in flyers_real}  # everything else is recent
        post, _ = self.run_mp('2026-12-10', used=used)
        self.assertNotEqual(post['word'], 'Zzqx')
        self.assertIn(post['word'].lower(), MP.NGHIA)

    def test_skips_words_used_in_last_60_days(self):
        words = [c[0] for c in POOL['flyers'] if c[0] != 'Zzqx']
        used = {w: '2026-11-01' for w in words if w != 'tent'}   # 39 days ago -> recent
        used['tent'] = '2026-10-11'                              # exactly 60 days ago -> allowed again
        post, state = self.run_mp('2026-12-10', used=used)
        self.assertEqual(post['word'], 'tent')
        self.assertEqual(state['tent'], '2026-12-10')
        self.assertEqual(len(state), len(used))

    def test_future_dated_usage_also_blocks(self):
        """Backfilling an older day after newer ones must not reuse a word picked for a later day."""
        words = [c[0] for c in POOL['flyers'] if c[0] != 'Zzqx']
        used = {w: '2026-12-20' for w in words if w != 'camel'}
        post, _ = self.run_mp('2026-12-10', used=used)
        self.assertEqual(post['word'], 'camel')

    def test_all_recent_falls_back_instead_of_crashing(self):
        used = {c[0].lower(): '2026-12-09' for c in POOL['flyers']}
        post, state = self.run_mp('2026-12-10', used=used)
        self.assertIn(post['word'], [c[0] for c in POOL['flyers'] if c[0] != 'Zzqx'])
        self.assertEqual(state[post['word'].lower()], '2026-12-10')

    def test_backfill_sequence_has_no_repeats(self):
        """social-backfill.yml runs make_post day after day with the same --state."""
        seen = []
        day = real_dt.date(2026, 11, 30)
        for _ in range(10):
            post, _ = self.run_mp(day.isoformat())
            seen.append(post['word'].lower())
            day += real_dt.timedelta(days=1)
        self.assertEqual(len(seen), len(set(seen)), seen)
        state = json.load(open(self.state))
        self.assertEqual(sorted(state), sorted(seen))

    def test_state_keys_lowercase_and_dir_created(self):
        self.assertFalse(os.path.exists(os.path.dirname(self.state)))
        post, state = self.run_mp('2026-12-24', data=XMAS)
        self.assertEqual(state, {post['word'].lower(): '2026-12-24'})

    def test_default_date_is_vietnam_today(self):
        class FakeDT(real_dt.datetime):
            @classmethod
            def now(cls, tz=None):
                return real_dt.datetime(2026, 12, 9, 17, 30, tzinfo=real_dt.timezone.utc)  # 00:30 on the 10th in VN
        fake = types.SimpleNamespace(datetime=FakeDT, timezone=real_dt.timezone, timedelta=real_dt.timedelta, date=real_dt.date)
        with mock.patch.object(MP, 'dt', fake):
            post, _ = self.run_mp(None)
        self.assertEqual(post['date'], '2026-12-10')


class Events(Base):
    def test_christmas_picks_event_word(self):
        post, _ = self.run_mp('2026-12-24', data=XMAS)
        self.assertIn(post['word'], ['Christmas tree', 'present', 'snowman'])
        self.assertNotEqual(post['word'], 'rice cake')
        self.assertEqual(post['pic'], MP.EV_PIC[post['word'].lower()])
        self.assertEqual(post['event'], 'xmas')
        self.assertEqual(post['tag'], 'Từ Giáng sinh cùng Mầm')
        self.assertIn('#GiángSinh', post['caption'])
        self.assertNotIn('#Cambridge', post['caption'])
        self.assertTrue(all(c['mascot'].endswith('mascot-xmas.svg') for _, c in LOG['cards']))

    def test_clock_set_to_post_day(self):
        """Game events (xmas/tet) depend on the page clock: must be the post's date, not today."""
        self.run_mp('2027-02-03')
        self.assertEqual(LOG['clock'], real_dt.datetime(2027, 2, 3, 12))


class Output(Base):
    def test_post_json_and_caption(self):
        post, _ = self.run_mp('2026-12-10')
        w = post['word']
        self.assertEqual(post['vi'], MP.NGHIA[w.lower()])
        self.assertEqual(post['type'], 'word')
        self.assertEqual(post['link'], MP.URL)
        for k in ('caption', 'say'):
            self.assertNotRegex(post[k], r'\{[A-Z]+\}', f'unfilled placeholder in {k}')
            self.assertIn(w, post[k])
        self.assertIn(post['vi'], post['caption'])
        self.assertIn(MP.URL, post['caption'])
        self.assertIn('#CambridgeFlyers', post['caption'])
        self.assertEqual(post['files'], {'square': 'image.png', 'story': 'story.png', 'og': 'og.png', 'audio': 'audio.mp3'})
        for f in post['files'].values():
            self.assertTrue(os.path.exists(os.path.join(self.dir, f)), f)

    def test_quiz_distractors(self):
        for date in ('2026-12-10', '2026-12-11', '2026-12-24'):
            with self.subTest(date=date):
                post, _ = self.run_mp(date, data=XMAS if date == '2026-12-24' else NORMAL)
                q = post['quizPics']
                self.assertEqual(len(q), 3)
                self.assertEqual(len(set(q)), 3)
                self.assertNotIn(post['pic'], q)
                self.assertTrue(set(q) <= ALL_PICS)

    def test_card_renders(self):
        post, _ = self.run_mp('2026-12-10')
        self.assertEqual([(v['width'], v['height'], c['fmt']) for v, c in LOG['cards']],
                         [(1080, 1080, 'square'), (1080, 1920, 'story'), (1200, 630, 'og')])
        for _, c in LOG['cards']:
            self.assertEqual((c['w'], c['e'], c['vi'], c['lv']), (post['word'], post['pic'], post['vi'], 'flyers'))
            self.assertEqual(c['mascot'], '../../dino/img/mascot.svg')
        self.assertTrue(LOG['goto'][0].endswith('/dino/index.html'))
        self.assertTrue(all(u.endswith('/tools/social/card.html') for u in LOG['goto'][1:]))

    def test_tts_request(self):
        post, _ = self.run_mp('2026-12-10')
        (req,) = LOG['tts']
        self.assertEqual(req.full_url, MP.TTS + urllib.request.quote(post['word'] + '. ' + post['desc']))
        self.assertEqual(req.get_header('Origin'), 'https://kids.tway.dev')
        self.assertEqual(open(os.path.join(self.dir, 'audio.mp3'), 'rb').read(), b'\xff' * 2000)

    def test_tts_failure_is_not_fatal(self):
        post, state = self.run_mp('2026-12-10', tts=OSError('offline'))
        self.assertNotIn('audio', post['files'])
        self.assertFalse(os.path.exists(os.path.join(self.dir, 'audio.mp3')))
        self.assertIn('offline', self.stderr)
        self.assertIn(post['word'].lower(), state)

    def test_tiny_tts_response_ignored(self):
        post, _ = self.run_mp('2026-12-10', tts=b'error')
        self.assertNotIn('audio', post['files'])


if __name__ == '__main__':
    unittest.main()
