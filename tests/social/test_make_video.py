"""make_video.py without Playwright or ffmpeg: the filming step and TTS are faked and the
ffmpeg command line is captured and checked (input numbering, audio mix, duration)."""
import contextlib
import io
import json
import os
import re
import shutil
import sys
import tempfile
import types
import unittest
import urllib.request
from unittest import mock

from _load import load_script

pw = types.ModuleType('playwright')
pw_async = types.ModuleType('playwright.async_api')
pw_async.async_playwright = None
pw.async_api = pw_async
with mock.patch.dict(sys.modules, {'playwright': pw, 'playwright.async_api': pw_async}):
    MV = load_script('make_video.py')
BA = load_script('build_article.py', env={'MEDIA_BASE': None})


class Ffmpeg(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(prefix='social-mv-')
        self.post = {'date': '2026-12-10', 'word': 'shampoo', 'pic': '🧴', 'desc': 'Wash hair.', 'level': 'flyers', 'event': None,
                     'quizPics': ['✏️', '🍍', '🧀'], 'files': {'square': 'image.png', 'story': 'story.png'}}
        json.dump(self.post, open(os.path.join(self.d, 'post.json'), 'w'))

    def tearDown(self):
        shutil.rmtree(self.d, ignore_errors=True)

    def run_mv(self, has_desc, has_word):
        cmds = []
        filmed = []

        async def film(post, frames_dir, three):
            filmed.append((post['word'], three))
            return 157, {'q': 6.1, 'tap': 7.3}  # thời điểm câu hỏi hiện và lúc chạm, do film() đo

        def tts(text, path):
            return has_desc if text == self.post['desc'] else has_word

        def run(cmd, check):
            cmds.append(cmd)
            open(cmd[-1], 'wb').write(b'mp4')

        with mock.patch.object(MV, 'film', film), mock.patch.object(MV, 'tts', tts), \
                mock.patch.object(MV.subprocess, 'run', run), mock.patch.object(sys, 'argv', ['make_video.py', self.d]), \
                contextlib.redirect_stdout(io.StringIO()):
            MV.main()
        (cmd,) = cmds
        return cmd, filmed

    def check_graph(self, cmd, n_audio_parts):
        n_inputs = cmd.count('-i')
        fc = cmd[cmd.index('-filter_complex') + 1]
        refs = [int(x) for x in re.findall(r'\[(\d+):[av]\]', fc)]
        self.assertTrue(all(r < n_inputs for r in refs), (refs, n_inputs))
        self.assertEqual(sorted(set(refs)), list(range(n_inputs)), 'every input used exactly by the graph')
        m = re.search(r'amix=inputs=(\d+)', fc)
        self.assertEqual(int(m.group(1)), n_audio_parts)
        mixed = re.search(r'((?:\[a\d+\])+)amix', fc).group(1)
        self.assertEqual(len(re.findall(r'\[a\d+\]', mixed)), n_audio_parts)
        self.assertEqual(cmd[cmd.index('-t', cmd.index('-filter_complex')) + 1], '16.0')
        self.assertEqual(cmd[0], 'ffmpeg')
        self.assertEqual(cmd[-1], os.path.join(self.d, 'video.mp4'))
        self.assertIn(os.path.join(self.d, 'story.png'), cmd)
        return fc

    def test_all_audio(self):
        cmd, filmed = self.run_mv(True, True)
        fc = self.check_graph(cmd, 4)  # desc + ting + word twice
        self.assertIn('volume=0.25,afade=t=out:st=0.05:d=0.45,adelay=7300:all=1', fc)  # ting at the measured tap time
        self.assertIn('[2:a]adelay=6500:all=1', fc)  # question read 0.4 s after it shows
        self.assertEqual(filmed, [('shampoo', None)])
        post = json.load(open(os.path.join(self.d, 'post.json')))
        self.assertEqual(post['files']['video'], 'video.mp4')
        self.assertEqual(post['files']['story'], 'story.png')

    def test_no_tts_at_all(self):
        self.check_graph(self.run_mv(False, False)[0], 1)  # only the "ting"

    def test_only_word(self):
        self.check_graph(self.run_mv(False, True)[0], 3)

    def test_only_desc(self):
        self.check_graph(self.run_mv(True, False)[0], 2)

    def test_three_flag_passed_to_film(self):
        sys_argv = ['make_video.py', self.d, '--three', '/x/three.min.js']
        seen = []

        async def film(post, frames_dir, three):
            seen.append(three)
            return 1, {}
        with mock.patch.object(MV, 'film', film), mock.patch.object(MV, 'tts', lambda *a: False), \
                mock.patch.object(MV.subprocess, 'run', lambda cmd, check: None), mock.patch.object(sys, 'argv', sys_argv), \
                contextlib.redirect_stdout(io.StringIO()):
            MV.main()
        self.assertEqual(seen, ['/x/three.min.js'])

    def test_duration_matches_article_metadata(self):
        """The article page's VideoObject says duration PT16S and the copy says "16 giây"."""
        total = MV.S1 + MV.S2 + MV.S3
        self.assertEqual(BA.DUR, f'PT{int(total)}S')
        self.assertEqual(total, int(total))


class Tts(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(prefix='social-tts-')
        self.p = os.path.join(self.d, 'a.mp3')

    def tearDown(self):
        shutil.rmtree(self.d, ignore_errors=True)

    def call(self, resp):
        def urlopen(req, timeout=None):
            self.req = req
            if isinstance(resp, Exception):
                raise resp
            return io.BytesIO(resp)
        with mock.patch.object(urllib.request, 'urlopen', urlopen), contextlib.redirect_stderr(io.StringIO()):
            return MV.tts('Hello & bye?', self.p)

    def test_ok(self):
        self.assertTrue(self.call(b'x' * 501))
        self.assertEqual(os.path.getsize(self.p), 501)
        self.assertEqual(self.req.full_url, MV.TTS + 'Hello%20%26%20bye%3F')
        self.assertEqual(self.req.get_header('Origin'), 'https://kids.tway.dev')

    def test_too_small(self):
        self.assertFalse(self.call(b'x' * 500))
        self.assertFalse(os.path.exists(self.p))

    def test_network_error(self):
        self.assertFalse(self.call(OSError('down')))


if __name__ == '__main__':
    unittest.main()
