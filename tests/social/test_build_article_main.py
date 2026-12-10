"""build_article.py end to end (main() and --rebuild) against a temporary repo copy:
new article, idempotent re-runs, backfill ordering/renumbering, slug collisions,
legacy-slug migration with 301 redirects, and the date check the workflows grep for."""
import contextlib
import io
import json
import os
import random
import re
import sys
import unittest
from unittest import mock

from _load import ROOT, TempRepo, load_script, make_post_dir

BA = load_script('build_article.py', env={'MEDIA_BASE': None})


def snapshot(d):
    out = {}
    for base, _, files in os.walk(d):
        for f in files:
            p = os.path.join(base, f)
            out[os.path.relpath(p, d)] = open(p, 'rb').read()
    return out


class Base(unittest.TestCase):
    def setUp(self):
        self.r = TempRepo(with_articles=getattr(self, 'WITH_ARTICLES', False))
        self.old = BA.REPO, BA.ART
        BA.REPO, BA.ART = self.r.dir, self.r.art

    def tearDown(self):
        BA.REPO, BA.ART = self.old
        self.r.cleanup()

    def run_main(self, *args):
        with mock.patch.object(sys, 'argv', ['build_article.py', *args]), contextlib.redirect_stdout(io.StringIO()) as out:
            BA.main()
        return out.getvalue()

    def post(self, date, word, **kw):
        return self.run_main(make_post_dir(self.r.dir, date, word, **kw))

    def index(self):
        return self.r.json('articles', 'index.json')

    def art(self, slug):
        return self.r.json('articles', slug, 'article.json')


class NewArticle(Base):
    def test_first_article(self):
        self.post('2026-12-10', 'shampoo')
        idx = self.index()
        self.assertEqual(idx, [{'n': 1, 'slug': 'shampoo-la-gi', 'date': '2026-12-10', 'word': 'shampoo', 'vi': 'dầu gội',
                                'pic': '🧴', 'level': 'flyers', 'event': None}])
        a = self.art('shampoo-la-gi')
        self.assertEqual((a['n'], a['levelName'], a['vi'], a['audio'], a['video'], a.get('og')), (1, 'Flyers', 'dầu gội', True, True, True))
        q = ['✏️', '🍍', '🧀', '🧴']
        random.Random('2026-12-10').shuffle(q)
        self.assertEqual(a['quiz'], q, 'quiz order must be seeded by the date (same as the video)')
        self.assertEqual(sorted(os.listdir(self.r.p('articles', 'shampoo-la-gi'))),
                         ['article.json', 'index.html', 'shampoo-la-gi-doc.jpg', 'shampoo-la-gi-og.jpg',
                          'shampoo-la-gi.jpg', 'shampoo-la-gi.mp3', 'shampoo-la-gi.mp4'])
        self.assertTrue(os.path.exists(self.r.p('articles', 'index.html')))
        self.assertIn('<loc>https://kids.tway.dev/articles/shampoo-la-gi</loc>', self.r.read('sitemap.xml'))
        self.assertTrue(os.path.exists(self.r.p('robots.txt')))

    def test_index_json_matches_workflow_date_grep(self):
        """social-post.yml / social-backfill.yml skip a day with: grep -q "\\"date\\": \\"$D\\"" articles/index.json"""
        self.post('2026-12-10', 'shampoo')
        self.assertIn('"date": "2026-12-10"', self.r.read('articles', 'index.json'))
        for wf in ('social-post.yml', 'social-backfill.yml'):
            self.assertIn('grep -q "\\"date\\": \\"$D\\"" articles/index.json',
                          open(os.path.join(ROOT, '.github', 'workflows', wf), encoding='utf-8').read(), wf)

    def test_meaning_from_post_wins_over_nghia(self):
        self.post('2026-12-10', 'shampoo', vi='dầu gội đầu')
        self.assertEqual(self.art('shampoo-la-gi')['vi'], 'dầu gội đầu')

    def test_optional_media_missing(self):
        self.post('2026-12-10', 'shampoo', audio=False, video=False, og=False)
        a = self.art('shampoo-la-gi')
        self.assertEqual((a['audio'], a['video'], a.get('og')), (False, False, None))
        self.assertEqual(sorted(os.listdir(self.r.p('articles', 'shampoo-la-gi'))),
                         ['article.json', 'index.html', 'shampoo-la-gi-doc.jpg', 'shampoo-la-gi.jpg'])

    def test_multi_word_event_word(self):
        self.post('2026-12-24', 'Christmas tree', pic='🎄', event='xmas', level='movers')
        a = self.art('christmas-tree-la-gi')
        self.assertEqual(a['levelName'], 'Giáng sinh')
        self.assertEqual(a['vi'], BA.NGHIA['christmas tree'])
        self.assertIn('<h1 id="h1"><span>Christmas tree</span> là gì?</h1>', self.r.read('articles', 'christmas-tree-la-gi', 'index.html'))


class Idempotent(Base):
    def test_same_day_rerun_is_a_noop(self):
        d = make_post_dir(self.r.dir, '2026-12-10', 'shampoo')
        self.run_main(d)
        before = snapshot(self.r.dir)
        out = self.run_main(d)
        self.assertIn('đã có bài, bỏ qua', out)
        self.assertEqual(snapshot(self.r.dir), before)
        # a different word for the same day is also refused (one article per day)
        self.post('2026-12-10', 'tent', pic='⛺')
        self.assertEqual(len(self.index()), 1)

    def test_rebuild_is_stable(self):
        self.post('2026-12-09', 'tent', pic='⛺')
        self.post('2026-12-10', 'shampoo')
        before = snapshot(self.r.dir)
        self.run_main('--rebuild')
        self.assertEqual(snapshot(self.r.dir), before)


class Ordering(Base):
    def test_backfill_older_day_is_inserted_and_renumbered(self):
        self.post('2026-12-10', 'shampoo')
        self.post('2026-12-12', 'tent', pic='⛺')
        self.post('2026-12-08', 'camel', pic='🐫')  # backfill
        idx = self.index()
        self.assertEqual([(x['n'], x['date'], x['word']) for x in idx],
                         [(1, '2026-12-08', 'camel'), (2, '2026-12-10', 'shampoo'), (3, '2026-12-12', 'tent')])
        for x in idx:
            self.assertEqual(self.art(x['slug'])['n'], x['n'], x['slug'])
        h = self.r.read('articles', 'shampoo-la-gi', 'index.html')
        self.assertIn('<a href="/articles/camel-la-gi" rel="prev">', h)
        self.assertIn('<a href="/articles/tent-la-gi" rel="next">', h)
        locs = re.findall(r'<loc>https://kids.tway.dev(/articles/[^<]+)</loc>', self.r.read('sitemap.xml'))
        self.assertEqual(locs, ['/articles/camel-la-gi', '/articles/shampoo-la-gi', '/articles/tent-la-gi'])
        self.assertIn('<lastmod>2026-12-12</lastmod><changefreq>daily</changefreq>', self.r.read('sitemap.xml'))

    def test_backfill_loop_like_workflow(self):
        """social-backfill.yml calls build_article once per date in sorted order; no duplicates."""
        words = [('2026-11-30', 'tent', '⛺'), ('2026-12-01', 'camel', '🐫'), ('2026-12-02', 'eagle', '🦅')]
        for d, w, p in words:
            self.post(d, w, pic=p)
        for d, w, p in words:  # second pass (workflow re-run) changes nothing
            self.post(d, w, pic=p)
        idx = self.index()
        self.assertEqual([x['date'] for x in idx], [d for d, _, _ in words])
        self.assertEqual(len({x['slug'] for x in idx}), len(idx))
        self.assertEqual([x['n'] for x in idx], [1, 2, 3])

    def test_same_word_twice_gets_suffixed_slug(self):
        self.post('2026-12-10', 'star', pic='⭐')
        self.post('2026-12-11', 'Star', pic='⭐')
        self.assertEqual([x['slug'] for x in self.index()], ['star-la-gi', 'star-la-gi-2'])
        self.assertTrue(os.path.exists(self.r.p('articles', 'star-la-gi-2', 'star-la-gi-2.mp4')))
        before = snapshot(self.r.dir)
        self.run_main('--rebuild')  # "-2" slugs are already canonical: no migration/redirect
        self.assertEqual(snapshot(self.r.dir), before)


class Migration(Base):
    def test_legacy_article_dir_is_renamed_with_redirect(self):
        d = self.r.p('articles', 'article-1')
        os.makedirs(d)
        for f in ('image.jpg', 'story.jpg', 'audio.mp3', 'video.mp4'):
            open(os.path.join(d, f), 'wb').write(f.encode())
        a = {'n': 1, 'date': '2026-12-01', 'type': 'word', 'event': None, 'level': 'flyers', 'levelName': 'Flyers', 'tag': 't',
             'word': 'tent', 'pic': '⛺', 'desc': 'You sleep in this.', 'caption': 'c', 'quiz': ['⛺', '🧀', '🍍', '✏️'],
             'audio': True, 'video': True}
        json.dump(a, open(os.path.join(d, 'article.json'), 'w'))
        json.dump([{'n': 1, 'date': '2026-12-01', 'word': 'tent', 'pic': '⛺', 'level': 'flyers', 'event': None}],
                  open(self.r.p('articles', 'index.json'), 'w'))
        self.post('2026-12-10', 'shampoo')
        self.assertFalse(os.path.exists(d))
        nd = self.r.p('articles', 'tent-la-gi')
        self.assertEqual(sorted(os.listdir(nd)), ['article.json', 'index.html', 'tent-la-gi-doc.jpg', 'tent-la-gi.jpg',
                                                   'tent-la-gi.mp3', 'tent-la-gi.mp4'])
        self.assertEqual(open(os.path.join(nd, 'tent-la-gi.mp4'), 'rb').read(), b'video.mp4')
        self.assertEqual(self.art('tent-la-gi')['slug'], 'tent-la-gi')
        self.assertEqual(self.art('tent-la-gi')['vi'], BA.NGHIA['tent'])
        self.assertEqual(self.index()[0]['old'], ['/articles/article-1'])
        reds = self.r.json('vercel.json')['redirects']
        self.assertIn({'source': '/articles/article-1', 'destination': '/articles/tent-la-gi', 'permanent': True}, reds)
        before = snapshot(self.r.dir)
        self.run_main('--rebuild')
        self.assertEqual(snapshot(self.r.dir), before, 'migration must run once only')


class CommittedOutputs(Base):
    """Rebuilding from the committed articles/index.json must reproduce the committed files
    (catches hand edits or a build_article change that was not re-run)."""
    WITH_ARTICLES = True

    def test_committed_outputs_are_up_to_date(self):
        idx = open(os.path.join(ROOT, 'articles', 'index.json'), 'rb').read()
        self.run_main('--rebuild')
        self.assertEqual(open(self.r.p('articles', 'index.json'), 'rb').read(), idx)
        self.assertEqual(self.r.read('sitemap.xml'), open(os.path.join(ROOT, 'sitemap.xml'), encoding='utf-8').read())
        self.assertEqual(self.r.json('vercel.json'), json.load(open(os.path.join(ROOT, 'vercel.json'))))


if __name__ == '__main__':
    unittest.main()
