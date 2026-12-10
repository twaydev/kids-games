"""Helpers for the tools/social Python tests (standard library only).

The scripts in tools/social run their entry point at import time (``main()`` /
``asyncio.run(main())`` on the last line), so they cannot be imported directly.
``load_script`` reads the source, drops that final call and executes the rest in a
fresh module whose ``__file__`` is the real path (so HERE/REPO resolve as in CI).
Tests then point the module globals (REPO, ART, ...) at a temporary copy.
"""
import json
import os
import re
import shutil
import sys
import tempfile
import socket
import types

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SOCIAL = os.path.join(ROOT, 'tools', 'social')

# No test may reach the network (TTS server, R2, ...): fail loudly instead.
_real_create_connection = socket.create_connection


def _guarded_create_connection(address, *a, **k):
    if address[0] not in ('127.0.0.1', 'localhost', '::1'):
        raise AssertionError(f'test tried to open a network connection to {address!r}')
    return _real_create_connection(address, *a, **k)


socket.create_connection = _guarded_create_connection

try:  # build_article needs Pillow; the social workflows install it, plain CI may not
    import PIL.Image  # noqa: F401
    HAVE_PIL = True
except Exception:  # pragma: no cover - depends on machine
    HAVE_PIL = False


def _stub_pil():
    """Tiny stand-in for PIL.Image: open() -> object whose save() copies the bytes."""
    if HAVE_PIL or 'PIL' in sys.modules:
        return

    class _Img:
        def __init__(self, p):
            self.p = p

        def convert(self, *_a, **_k):
            return self

        def resize(self, *_a, **_k):
            return self

        def save(self, out, **_k):
            shutil.copyfile(self.p, out)

    img = types.ModuleType('PIL.Image')
    img.open = _Img
    pil = types.ModuleType('PIL')
    pil.Image = img
    sys.modules['PIL'] = pil
    sys.modules['PIL.Image'] = img


def load_script(name, env=None):
    """Execute tools/social/<name> without its trailing entry-point call."""
    path = os.path.join(SOCIAL, name)
    src = open(path, encoding='utf-8').read()
    stripped = re.sub(r'\n(?:asyncio\.run\(main\(\)\)|main\(\))\s*$', '\n', src)
    assert stripped != src, f'{name}: could not find the trailing entry-point call'
    if name == 'build_article.py':
        _stub_pil()
    mod = types.ModuleType(name[:-3] + '_under_test')
    mod.__file__ = path
    old = {}
    for k, v in (env or {}).items():
        old[k] = os.environ.get(k)
        if v is None:
            os.environ.pop(k, None)
        else:
            os.environ[k] = v
    try:
        exec(compile(stripped, path, 'exec'), mod.__dict__)
    finally:
        for k, v in old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
    return mod


def write_png(path, size=(8, 8), color=(120, 200, 90)):
    if HAVE_PIL:
        from PIL import Image
        Image.new('RGB', size, color).save(path)
    else:
        open(path, 'wb').write(b'\x89PNG fake')


class TempRepo:
    """Temporary repo root with the files build_article reads (index.html, vercel.json)."""

    def __init__(self, with_articles=False):
        self.dir = tempfile.mkdtemp(prefix='social-test-')
        shutil.copy(os.path.join(ROOT, 'index.html'), self.dir)
        shutil.copy(os.path.join(ROOT, 'vercel.json'), self.dir)
        self.art = os.path.join(self.dir, 'articles')
        if with_articles:
            shutil.copytree(os.path.join(ROOT, 'articles'), self.art)

    def p(self, *a):
        return os.path.join(self.dir, *a)

    def read(self, *a):
        return open(self.p(*a), encoding='utf-8').read()

    def json(self, *a):
        return json.loads(self.read(*a))

    def cleanup(self):
        shutil.rmtree(self.dir, ignore_errors=True)


def make_post_dir(root, date, word, pic='🧴', desc='You use this to wash your hair.', level='flyers',
                  event=None, vi=None, quiz=('✏️', '🍍', '🧀'), audio=True, video=True, og=True, **extra):
    """Write out/<date>/word/ like make_post.py (+ make_video.py) would."""
    d = os.path.join(root, 'out', date, 'word')
    os.makedirs(d, exist_ok=True)
    files = {}
    for k, n in (('square', 'image.png'), ('story', 'story.png')) + ((('og', 'og.png'),) if og else ()):
        write_png(os.path.join(d, n))
        files[k] = n
    if audio:
        open(os.path.join(d, 'audio.mp3'), 'wb').write(b'ID3' + b'\0' * 600)
        files['audio'] = 'audio.mp3'
    if video:
        open(os.path.join(d, 'video.mp4'), 'wb').write(b'\0\0\0\x18ftypmp42')
        files['video'] = 'video.mp4'
    post = {'date': date, 'type': 'word', 'event': event, 'level': level, 'word': word, 'pic': pic, 'desc': desc,
            'say': 'x', 'tag': 'Từ mới cùng Mầm', 'quizPics': list(quiz), 'caption': 'cap', 'link': 'u', 'files': files}
    if vi is not None:
        post['vi'] = vi
    post.update(extra)
    json.dump(post, open(os.path.join(d, 'post.json'), 'w'), ensure_ascii=False)
    return d
