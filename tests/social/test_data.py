"""Static data the daily post depends on: nghia.json, the game word list it is matched against,
event pictures, backfill.txt, committed articles/ state and how the workflows call the scripts."""
import datetime as dt
import json
import os
import re
import unittest

from _load import ROOT, SOCIAL

WF = os.path.join(ROOT, '.github', 'workflows')


def read(*p):
    return open(os.path.join(ROOT, *p), encoding='utf-8').read()


def nghia_pairs():
    pairs = []
    json.loads(read('tools', 'social', 'nghia.json'), object_pairs_hook=lambda kv: pairs.extend(kv) or dict(kv))
    return pairs


NGHIA = json.loads(read('tools', 'social', 'nghia.json'))
WORDS = {k: v for k, v in NGHIA.items() if not k.startswith('_')}
GAME = read('dino', 'game.js')  # logic game (bản v2) nằm ở game.js


def pice_keys():
    """Keys of the game's picture table (const PICE={...}) in dino/game.js."""
    s = GAME.index('const PICE={')
    body = GAME[s:GAME.index('};', s)]
    return [a or b for a, b in re.findall(r"(?:[{,\n])\s*(?:'([^']+)'|([A-Za-z][\w-]*))\s*:\s*'", body)]


def vocab_words():
    """First item of every [word, ...] row in dino/bank.js and dino/questions.js (VOC and THEME lists)."""
    src = read('dino', 'bank.js') + read('dino', 'questions.js')
    return {w.lower() for w in re.findall(r'\[\s*"([^"]+)"\s*,', src) + re.findall(r"\[\s*'([^']+)'\s*,", src)}


def event_words():
    out = {}
    for ev in ('xmas', 'tet'):
        m = re.search(r"EVENT==='" + ev + r"'\?\{name:'[^']*'.*?words:\[(.*?)\]\}", GAME, re.S)
        out[ev] = re.findall(r"\[\s*'((?:[^'\\]|\\.)*)'\s*,", m.group(1))
    return out


def ev_pic():
    src = read('tools', 'social', 'make_post.py')
    m = re.search(r'EV_PIC = (\{.*?\})\n', src, re.S)
    return eval(m.group(1), {})  # literal dict of str -> str


class Nghia(unittest.TestCase):
    def test_valid_and_clean(self):
        pairs = nghia_pairs()
        keys = [k for k, _ in pairs]
        self.assertEqual(len(keys), len(set(keys)), 'duplicate keys in nghia.json (json keeps only the last one)')
        self.assertGreater(len(WORDS), 200)
        for k, v in WORDS.items():
            with self.subTest(word=k):
                self.assertIsInstance(v, str)
                self.assertTrue(v.strip(), 'empty meaning')
                self.assertEqual(v, v.strip(), 'meaning not trimmed')
                self.assertNotIn('  ', v)
                self.assertEqual(k, k.strip().lower(), 'keys must be trimmed lower case (lookups use word.lower())')

    def test_meanings_unique(self):
        seen = {}
        for k, v in WORDS.items():
            self.assertNotIn(v.lower(), seen, f'{k!r} and {seen.get(v.lower())!r} have the same meaning')
            seen[v.lower()] = k

    def test_every_pickable_game_word_has_meaning(self):
        """make_post picks from PICE words found in VOC/THEME lists and silently drops words without a meaning."""
        pice = pice_keys()
        self.assertGreater(len(pice), 150, 'PICE parser found too few keys; did dino/game.js change shape?')
        pickable = [k for k in pice if k.lower() in vocab_words()]
        self.assertGreater(len(pickable), 150)
        missing = [k for k in pickable if k.lower() not in WORDS]
        self.assertEqual(missing, [], 'add these to tools/social/nghia.json')

    def test_enough_words_for_no_repeat_window(self):
        """make_post avoids words used in the last 60 days; fewer pickable words would force repeats."""
        self.assertGreaterEqual(len([k for k in pice_keys() if k.lower() in WORDS and k.lower() in vocab_words()]), 60)

    def test_no_orphan_meanings(self):
        known = {k.lower() for k in pice_keys()} | set(ev_pic())
        self.assertEqual(sorted(set(WORDS) - known), [], 'meanings for words the post can never pick')


class Events(unittest.TestCase):
    def test_parsers(self):
        ev = event_words()
        self.assertEqual(len(ev['xmas']), 12)
        self.assertEqual(len(ev['tet']), 12)

    def test_every_event_picture_has_meaning(self):
        self.assertEqual([k for k in ev_pic() if k not in WORDS], [])

    def test_event_pictures_are_game_event_words(self):
        words = {w.lower() for ws in event_words().values() for w in ws}
        self.assertEqual(sorted(set(ev_pic()) - words), [], 'EV_PIC entries that the game never offers')

    # BUG (data): the Tết word "rice cake" (dino/game.js EVN.words) has no picture in
    # make_post.EV_PIC and no meaning in nghia.json, so it can never be the daily Tết word.
    @unittest.expectedFailure
    def test_every_game_event_word_is_pickable(self):
        pics = ev_pic()
        missing = [w for ws in event_words().values() for w in ws if w.lower() not in pics or w.lower() not in WORDS]
        self.assertEqual(missing, [])


class Backfill(unittest.TestCase):
    RX = re.compile(r'^[0-9]{4}-[0-9]{2}-[0-9]{2}$')  # same as social-backfill.yml grep -E

    def lines(self):
        return open(os.path.join(SOCIAL, 'backfill.txt'), encoding='utf-8', newline='').read().split('\n')

    def test_workflow_regex_unchanged(self):
        self.assertIn("grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' tools/social/backfill.txt", read('.github', 'workflows', 'social-backfill.yml'))

    def test_lines_are_comments_blank_or_dates(self):
        """A stray space or CRLF makes the workflow silently skip that date."""
        dates = []
        for i, line in enumerate(self.lines(), 1):
            with self.subTest(line=i):
                if not line or line.startswith('#'):
                    continue
                self.assertRegex(line, self.RX, f'line {i} {line!r} would be ignored by the workflow')
                dt.date.fromisoformat(line)  # real calendar date
                dates.append(line)
        self.assertEqual(len(dates), len(set(dates)), 'duplicate dates')

    def test_selection_logic(self):
        """Emulate 'Chọn các ngày chưa có bài' against the committed articles/index.json."""
        idx = read('articles', 'index.json')
        todo = sorted({l for l in self.lines() if self.RX.match(l) and f'"date": "{l}"' not in idx})
        done = {x['date'] for x in json.loads(idx)}
        self.assertTrue(set(todo).isdisjoint(done))
        for d in todo:
            self.assertLessEqual(dt.date.fromisoformat(d), dt.date(2100, 1, 1))


class CommittedArticles(unittest.TestCase):
    def test_index_matches_article_dirs(self):
        idx = json.loads(read('articles', 'index.json'))
        self.assertEqual([x['n'] for x in idx], list(range(1, len(idx) + 1)))
        self.assertEqual([x['date'] for x in idx], sorted(x['date'] for x in idx))
        self.assertEqual(len({x['date'] for x in idx}), len(idx), 'two articles on one day')
        self.assertEqual(len({x['slug'] for x in idx}), len(idx))
        for x in idx:
            with self.subTest(slug=x['slug']):
                self.assertRegex(x['slug'], r'^[a-z0-9-]+-la-gi(-\d+)?$')
                a = json.loads(read('articles', x['slug'], 'article.json'))
                for k in ('n', 'slug', 'date', 'word', 'pic', 'level', 'event'):
                    self.assertEqual(a[k], x[k], k)
                self.assertIn(a['pic'], a['quiz'])
                self.assertEqual(len(a['quiz']), len(set(a['quiz'])))
                self.assertTrue(os.path.exists(os.path.join(ROOT, 'articles', x['slug'], 'index.html')))

    def test_used_json_covers_published_words(self):
        used = json.loads(read('articles', 'used.json'))
        for x in json.loads(read('articles', 'index.json')):
            self.assertIn(x['word'].lower(), used)
            self.assertGreaterEqual(used[x['word'].lower()], x['date'])

    def test_media_not_committed(self):
        """push_media.sh moves jpg/mp3/mp4 to R2; only article.json and index.html stay in git."""
        for base, _, files in os.walk(os.path.join(ROOT, 'articles')):
            for f in files:
                if f.endswith(('.mp3', '.mp4')):
                    self.fail(f'{os.path.join(base, f)} should live on R2')


class Workflows(unittest.TestCase):
    def test_make_post_cli_matches_workflow(self):
        src = read('tools', 'social', 'make_post.py')
        opts = set(re.findall(r"add_argument\('(--[a-z]+)'", src))
        for wf in ('social-post.yml', 'social-backfill.yml'):
            calls = re.findall(r'tools/social/make_post\.py([^\n;]*)', read('.github', 'workflows', wf))
            self.assertTrue(calls, wf)
            for c in calls:
                used = set(re.findall(r'(--[a-z]+)', c))
                self.assertLessEqual(used, opts, f'{wf}: {c}')
                self.assertIn('--state articles/used.json', c)

    def test_pipeline_paths_line_up(self):
        post = read('.github', 'workflows', 'social-post.yml')
        self.assertIn('make_post.py --date "$D" --out out', post)
        self.assertIn('make_video.py "out/$D/word"', post)
        self.assertIn('build_article.py "out/$D/word"', post)
        self.assertIn('git add -A articles sitemap.xml robots.txt vercel.json', post)
        self.assertIn('git add -A articles sitemap.xml robots.txt vercel.json', read('.github', 'workflows', 'social-backfill.yml'))
        # make_post writes <out>/<date>/<type>/ with type defaulting to "word"
        self.assertIn("os.path.join(a.out, a.date, a.type)", read('tools', 'social', 'make_post.py'))
        self.assertIn("ap.add_argument('--type', default='word')", read('tools', 'social', 'make_post.py'))


if __name__ == '__main__':
    unittest.main()
