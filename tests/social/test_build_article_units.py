"""Pure functions of tools/social/build_article.py: slugs, media paths, page/listing HTML,
JSON-LD, escaping, sitemap.xml and vercel.json redirects."""
import contextlib
import io
import json
import os
import re
import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

from _load import ROOT, TempRepo, load_script

BA = load_script('build_article.py', env={'MEDIA_BASE': None})
SITE = 'https://kids.tway.dev'


def article(word='shampoo', n=1, date='2026-12-10', slug=None, **kw):
    a = {'n': n, 'slug': slug or BA.slug_base(word), 'date': date, 'type': 'word', 'event': None, 'level': 'flyers',
         'levelName': 'Flyers', 'tag': 'Từ mới cùng Mầm', 'word': word, 'vi': 'dầu gội', 'pic': '🧴',
         'desc': 'You use this to wash your hair.', 'caption': 'c', 'quiz': ['✏️', '🍍', '🧀', '🧴'],
         'audio': True, 'video': True, 'og': True}
    a.update(kw)
    return a


def ld_blocks(html):
    return [json.loads(m) for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)]


class Tags(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags, self.metas, self.links, self.text = [], {}, {}, []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a))
        if tag == 'meta':
            self.metas[a.get('property') or a.get('name')] = a.get('content')
        if tag == 'link' and a.get('rel') == 'canonical':
            self.links['canonical'] = a.get('href')

    def handle_data(self, d):
        self.text.append(d)


def parse(html):
    t = Tags()
    t.feed(html)
    return t


class Slug(unittest.TestCase):
    def test_slugify(self):
        cases = {
            'shampoo': 'shampoo', 'Christmas tree': 'christmas-tree', 'T-shirt': 't-shirt', 'alarm clock': 'alarm-clock',
            'Happy New Year': 'happy-new-year', '  ice   cream  ': 'ice-cream', "Santa's sleigh": 'santa-s-sleigh',
            'Đà Nẵng': 'da-nang', 'bánh chưng': 'banh-chung', 'ĐƯỜNG': 'duong', 'polar bear 2': 'polar-bear-2',
            'café': 'cafe', '--x--': 'x',
        }
        for word, want in cases.items():
            with self.subTest(word=word):
                self.assertEqual(BA.slugify(word), want)

    def test_slug_base(self):
        self.assertEqual(BA.slug_base('Christmas tree'), 'christmas-tree-la-gi')
        self.assertEqual(BA.slug_base('shampoo'), 'shampoo-la-gi')

    def test_new_slug_avoids_collisions(self):
        items = []
        s1 = BA.new_slug('star', items)
        items.append({'slug': s1})
        s2 = BA.new_slug('Star', items)
        items.append({'slug': s2})
        s3 = BA.new_slug('star', items)
        self.assertEqual([s1, s2, s3], ['star-la-gi', 'star-la-gi-2', 'star-la-gi-3'])

    def test_new_slug_ignores_self(self):
        me = {'slug': 'star-la-gi'}
        self.assertEqual(BA.new_slug('star', [me, {'slug': 'x'}], me=me), 'star-la-gi')

    def test_every_known_word_has_a_distinct_nonempty_slug(self):
        words = [k for k in BA.NGHIA if not k.startswith('_')]
        slugs = {}
        for w in words:
            s = BA.slugify(w)
            self.assertRegex(s, r'^[a-z0-9]+(-[a-z0-9]+)*$', w)
            self.assertNotIn(s, slugs, f'{w!r} and {slugs.get(s)!r} share a slug')
            slugs[s] = w


class MediaPaths(unittest.TestCase):
    def test_file_names_and_keys(self):
        x = {'slug': 'shampoo-la-gi'}
        self.assertEqual(BA.path(x), '/articles/shampoo-la-gi')
        self.assertEqual({k: BA.fname(x, k) for k in ('image', 'story', 'og', 'audio', 'video')},
                         {'image': 'shampoo-la-gi.jpg', 'story': 'shampoo-la-gi-doc.jpg', 'og': 'shampoo-la-gi-og.jpg',
                          'audio': 'shampoo-la-gi.mp3', 'video': 'shampoo-la-gi.mp4'})
        self.assertEqual(BA.mkey(x, 'video'), 'articles/shampoo-la-gi/shampoo-la-gi.mp4')
        self.assertEqual(BA.murl(x, 'image'), 'https://dino-media.tway.dev/articles/shampoo-la-gi/shampoo-la-gi.jpg')

    def test_media_base_env_override(self):
        m = load_script('build_article.py', env={'MEDIA_BASE': 'http://cdn.test'})
        self.assertEqual(m.murl({'slug': 's'}, 'audio'), 'http://cdn.test/articles/s/s.mp3')

    def test_media_rewrite_matches_media_base(self):
        """Share button fetches /media/<key>; vercel.json must proxy that to the R2 host used by murl()."""
        v = json.load(open(os.path.join(ROOT, 'vercel.json')))
        rw = [r for r in v.get('rewrites', []) if r['source'].startswith('/media/')]
        self.assertEqual(len(rw), 1)
        src, dst = rw[0]['source'], rw[0]['destination']
        key = BA.mkey({'slug': 's-la-gi'}, 'video')
        # emulate Vercel :path* substitution
        self.assertEqual(src, '/media/:path*')
        self.assertEqual(dst.replace(':path*', key), BA.murl({'slug': 's-la-gi'}, 'video'))

    def test_push_media_publishes_under_same_keys_and_host(self):
        sh = open(os.path.join(ROOT, 'tools', 'social', 'push_media.sh'), encoding='utf-8').read()
        self.assertIn('https://dino-media.tway.dev/$f', sh)
        self.assertIn('"$BUCKET/$f"', sh)
        self.assertIn("find articles -type f", sh)
        # every media kind build_article writes must be matched by push_media's find
        for k in ('image', 'story', 'og', 'audio', 'video'):
            ext = BA.fname({'slug': 's'}, k).rsplit('.', 1)[1]
            self.assertIn(f"'*.{ext}'", sh, k)


class Texts(unittest.TestCase):
    longMessage = False

    def test_vi_date(self):
        self.assertEqual(BA.vi_date('2026-12-10'), 'Thứ năm, 10/12/2026')
        self.assertEqual(BA.vi_date('2026-12-13'), 'Chủ nhật, 13/12/2026')
        self.assertEqual(BA.vi_date('2026-12-07'), 'Thứ hai, 7/12/2026')

    def test_vi_fallback(self):
        self.assertEqual(BA.vi({'word': 'Shampoo'}), 'dầu gội')
        self.assertEqual(BA.vi({'word': 'shampoo', 'vi': 'X'}), 'X')
        self.assertEqual(BA.vi({'word': 'no-such-word'}), '')

    def test_cap(self):
        self.assertEqual(BA.cap('ice cream'), 'Ice cream')
        self.assertEqual(BA.cap(''), '')

    def test_iso(self):
        self.assertEqual(BA.iso('2026-12-10'), '2026-12-10T05:00:00+07:00')


class Page(unittest.TestCase):
    def render(self, a, items=None):
        return BA.page(a, items or [a])

    def test_title_desc_canonical_og(self):
        a = article()
        h = self.render(a)
        t = parse(h)
        url = SITE + '/articles/shampoo-la-gi'
        self.assertIn('<title>Shampoo là gì? Nghĩa tiếng Việt và cách đọc cho bé</title>', h)
        self.assertEqual(t.links['canonical'], url)
        self.assertEqual(t.metas['og:url'], url)
        self.assertEqual(t.metas['og:type'], 'article')
        self.assertEqual(t.metas['og:image'], BA.murl(a, 'og'))
        self.assertEqual((t.metas['og:image:width'], t.metas['og:image:height']), ('1200', '630'))
        self.assertEqual(t.metas['og:video'], BA.murl(a, 'video'))
        d = t.metas['description']
        self.assertTrue(d.startswith('Shampoo là gì? Shampoo nghĩa là dầu gội. '), d)
        self.assertLessEqual(len(d), 158)
        self.assertEqual(t.metas['og:description'], d)
        self.assertEqual(t.metas['article:published_time'], '2026-12-10T05:00:00+07:00')

    def test_og_image_falls_back_to_square(self):
        a = article(og=False)
        t = parse(self.render(a))
        self.assertEqual(t.metas['og:image'], BA.murl(a, 'image'))
        self.assertEqual((t.metas['og:image:width'], t.metas['og:image:height']), ('1080', '1080'))

    def test_desc_without_meaning(self):
        a = article(word='zzqx', vi='')
        d = parse(self.render(a)).metas['description']
        self.assertTrue(d.startswith('Zzqx là gì? Bé học'), d)
        self.assertNotIn('nghĩa là', d)

    def test_long_desc_truncated_on_word_boundary(self):
        a = article(vi='một nghĩa rất rất dài ' * 12)
        d = parse(self.render(a)).metas['description']
        self.assertLessEqual(len(d), 158)
        self.assertTrue(d.endswith('…'))
        self.assertFalse(d[:-1].endswith(' '))

    def test_json_ld_valid(self):
        a = article()
        blocks = ld_blocks(self.render(a))
        self.assertEqual([b['@type'] for b in blocks], ['Article', 'BreadcrumbList', 'FAQPage', 'VideoObject'])
        art, bc, faq, vid = blocks
        self.assertTrue(faq['mainEntity'] and all(q['@type'] == 'Question' and q['acceptedAnswer']['text'] for q in faq['mainEntity']))
        self.assertEqual(faq['mainEntity'][0]['name'], 'Shampoo là gì?')
        self.assertIn('dầu gội', faq['mainEntity'][0]['acceptedAnswer']['text'])
        self.assertEqual(art['mainEntityOfPage'], SITE + '/articles/shampoo-la-gi')
        self.assertEqual(art['datePublished'], '2026-12-10T05:00:00+07:00')
        self.assertEqual(art['image'], [BA.murl(a, 'og'), BA.murl(a, 'image')])
        self.assertEqual(art['about']['name'], 'shampoo')
        self.assertEqual([i['position'] for i in bc['itemListElement']], [1, 2, 3])
        self.assertEqual(bc['itemListElement'][-1]['item'], SITE + '/articles/shampoo-la-gi')
        self.assertEqual(vid['duration'], 'PT16S')
        self.assertEqual(vid['contentUrl'], BA.murl(a, 'video'))
        for b in blocks:
            self.assertEqual(b['@context'], 'https://schema.org')

    def test_no_video(self):
        a = article(video=False, audio=False)
        h = self.render(a)
        self.assertEqual([b['@type'] for b in ld_blocks(h)], ['Article', 'BreadcrumbList', 'FAQPage'])
        self.assertNotIn('<video', h)
        self.assertNotIn('og:video', h)
        self.assertNotIn('data-tiktok="', h)
        self.assertNotIn('<audio', h)

    def test_share_video_uses_media_proxy(self):
        h = self.render(article())
        self.assertIn('data-tiktok="/media/articles/shampoo-la-gi/shampoo-la-gi.mp4"', h)
        self.assertIn('https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fkids.tway.dev%2Farticles%2Fshampoo-la-gi', h)

    def test_quiz_marks_exactly_one_correct(self):
        t = parse(self.render(article()))
        oks = [a.get('data-ok') for tag, a in t.tags if tag == 'button' and 'data-ok' in a]
        self.assertEqual(sorted(oks), ['0', '0', '0', '1'])

    def test_prev_next_and_others(self):
        items = [article('cat', 1, '2026-12-01'), article('dog', 2, '2026-12-02'), article('egg', 3, '2026-12-03')]
        h = BA.page(items[1], items)
        self.assertIn('<a href="/articles/cat-la-gi" rel="prev">← cat</a>', h)
        self.assertIn('<a href="/articles/egg-la-gi" rel="next">egg →</a>', h)
        first = BA.page(items[0], items)
        self.assertNotIn('rel="prev"', first)
        # "Các bài trước" lists the other articles, newest first, never the current one
        more = first[first.index('id="h-more"'):]
        self.assertLess(more.index('/articles/egg-la-gi'), more.index('/articles/dog-la-gi'))
        self.assertNotIn('class="ch" href="/articles/cat-la-gi"', more)

    def test_event_level_name_shown(self):
        # no meaning -> event lead; with a meaning -> short answer + event sentence
        h = self.render(article('zzqx', event='xmas', levelName='Giáng sinh', vi=''))
        self.assertTrue('<span class="lvp">Giáng sinh</span>' in h)
        self.assertTrue('Mùa Giáng sinh trên Đảo Khủng Long!' in h)
        h = self.render(article(event='tet', levelName='Tết'))
        self.assertTrue('“shampoo” nghĩa là dầu gội. Từ Tết hôm nay của Mầm.' in h)

    def test_html_escaping_of_untrusted_text(self):
        evil = '<x-evil a="1">'
        a = article(word='Tom & "Jerry" ' + evil, vi='a<x-evil2>&b"c', desc="It's </script><x-evil3> \"here\"",
                    pic='<x-evil4>', quiz=['<x-evil5>', '🍍', '🧀', '<x-evil4>'], slug='tom-jerry-x-evil-a-1-la-gi')
        other = article('o"<x-evil6>', 2, '2026-12-11', slug='o-la-gi')
        h = BA.page(a, [a, other])
        t = parse(h)
        names = {tag for tag, _ in t.tags}
        self.assertFalse({n for n in names if n.startswith('x-evil')}, 'raw markup leaked into the page')
        # attribute values survive escaping intact
        self.assertIn('a<x-evil2>&b"c', t.metas['description'])
        self.assertEqual(t.metas['og:title'], 'Tom & "Jerry" <x-evil a="1"> là gì? Nghĩa tiếng Việt và cách đọc cho bé')
        # JSON-LD stays valid JSON and cannot close its <script>
        blocks = ld_blocks(h)
        self.assertEqual(blocks[0]['about']['name'], a['word'])
        self.assertIn(a['desc'], blocks[0]['about']['description'])
        # the quiz option text is escaped and still recognised as the right answer
        oks = [x.get('data-ok') for tag, x in t.tags if tag == 'button' and 'data-ok' in x]
        self.assertEqual(oks.count('1'), 1)


class Listing(unittest.TestCase):
    def test_listing(self):
        items = [article('cat', 1, '2026-12-01'), article('dog', 2, '2026-12-02')]
        h = BA.listing(items)
        t = parse(h)
        self.assertEqual(t.links['canonical'], SITE + '/articles')
        self.assertEqual(t.metas['og:type'], 'website')
        self.assertEqual(t.metas['og:image'], BA.murl(items[-1], 'image'))
        (cp,) = ld_blocks(h)
        self.assertEqual(cp['@type'], 'CollectionPage')
        lst = cp['mainEntity']['itemListElement']
        self.assertEqual([(i['position'], i['url']) for i in lst],
                         [(1, SITE + '/articles/dog-la-gi'), (2, SITE + '/articles/cat-la-gi')])
        self.assertLess(h.index('href="/articles/dog-la-gi"'), h.index('href="/articles/cat-la-gi"'))

    def test_empty_listing(self):
        t = parse(BA.listing([]))
        self.assertEqual(t.metas['og:image'], SITE + '/assets/og2.jpg')


class SitemapAndRedirects(unittest.TestCase):
    def setUp(self):
        self.r = TempRepo()
        self.old = BA.REPO, BA.ART
        BA.REPO, BA.ART = self.r.dir, self.r.art

    def tearDown(self):
        BA.REPO, BA.ART = self.old
        self.r.cleanup()

    def sm(self):
        ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
        root = ET.parse(self.r.p('sitemap.xml')).getroot()
        return [(u.find('s:loc', ns).text, getattr(u.find('s:lastmod', ns), 'text', None)) for u in root.findall('s:url', ns)]

    def test_sitemap(self):
        items = [article('cat', 1, '2026-12-01'), article('dog', 2, '2026-12-02')]
        BA.sitemap(items)
        rows = self.sm()
        locs = [l for l, _ in rows]
        self.assertEqual(len(locs), len(set(locs)), 'duplicate <loc>')
        n = len(BA.STATIC)
        self.assertEqual(locs[:n], [SITE + u for u, _, _ in BA.STATIC])
        self.assertEqual(rows[n:], [(SITE + '/articles/cat-la-gi', '2026-12-01'), (SITE + '/articles/dog-la-gi', '2026-12-02')])
        self.assertIn((SITE + '/articles', '2026-12-02'), rows)
        robots = self.r.read('robots.txt')
        self.assertTrue(robots.startswith('User-agent: *\nAllow: /\n'), robots)
        self.assertTrue(robots.endswith(f'Sitemap: {SITE}/sitemap.xml\n'), robots)
        for bot in ('GPTBot', 'ClaudeBot', 'PerplexityBot'):
            self.assertIn(f'User-agent: {bot}\nAllow: /\n', robots)
        self.assertNotIn('Disallow', robots)
        llms = self.r.read('llms.txt')
        self.assertTrue(llms.startswith('# Đảo Khủng Long\n'), llms)
        self.assertLess(llms.index('/articles/dog-la-gi'), llms.index('/articles/cat-la-gi'), 'llms.txt: newest first')
        first = self.r.read('sitemap.xml')
        BA.sitemap(items)
        self.assertEqual(self.r.read('sitemap.xml'), first, 'sitemap not deterministic')

    def test_sitemap_rewrites_robots_and_handles_no_items(self):
        open(self.r.p('robots.txt'), 'w').write('custom\n')
        BA.sitemap([])
        self.assertIn(f'Sitemap: {SITE}/sitemap.xml', self.r.read('robots.txt'))
        self.assertEqual(len(self.sm()), len(BA.STATIC))

    def test_redirects(self):
        v = self.r.json('vercel.json')
        v['redirects'] = [{'source': '/old-home', 'destination': '/', 'permanent': True},
                          {'source': '/articles/stale', 'destination': '/articles/x', 'permanent': True}]
        json.dump(v, open(self.r.p('vercel.json'), 'w'))
        items = [dict(article('cat', 1), old=['/articles/article-1']), article('dog', 2)]
        BA.redirects(items)
        v2 = self.r.json('vercel.json')
        self.assertEqual(v2['redirects'], [{'source': '/old-home', 'destination': '/', 'permanent': True},
                                           {'source': '/articles/article-1', 'destination': '/articles/cat-la-gi', 'permanent': True}])
        self.assertEqual(v2['rewrites'], v['rewrites'])
        self.assertEqual(v2['headers'], v['headers'])
        before = os.stat(self.r.p('vercel.json')).st_mtime_ns
        text = self.r.read('vercel.json')
        BA.redirects(items)  # unchanged -> file untouched
        self.assertEqual(self.r.read('vercel.json'), text)
        self.assertEqual(os.stat(self.r.p('vercel.json')).st_mtime_ns, before)

    def test_repo_redirects_match_index(self):
        """The committed vercel.json is what build_article would generate from articles/index.json."""
        items = json.load(open(os.path.join(ROOT, 'articles', 'index.json')))
        BA.redirects(items)
        self.assertEqual(self.r.json('vercel.json'), json.load(open(os.path.join(ROOT, 'vercel.json'))))


if __name__ == '__main__':
    unittest.main()
