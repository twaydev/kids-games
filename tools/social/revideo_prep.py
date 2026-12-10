"""Chuẩn bị quay lại video cho một bài đã đăng: dựng post.json từ articles/<slug>/article.json
và tải ảnh dọc (thẻ cuối video) từ R2. Dùng:  python3 tools/social/revideo_prep.py <slug> <thư-mục-ra>"""
import json, os, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
MEDIA = os.environ.get('MEDIA_BASE', 'https://dino-media.tway.dev')
slug, out = sys.argv[1], sys.argv[2]
a = json.load(open(os.path.join(REPO, 'articles', slug, 'article.json')))
os.makedirs(out, exist_ok=True)
# Cloudflare chặn User-Agent mặc định của Python: gửi kèm User-Agent riêng
req = urllib.request.Request(f'{MEDIA}/articles/{slug}/{slug}-doc.jpg', headers={'User-Agent': 'Mozilla/5.0 (compatible; dino-social/1.0)'})
open(os.path.join(out, 'story.jpg'), 'wb').write(urllib.request.urlopen(req, timeout=60).read())
post = {'date': a['date'], 'type': a.get('type', 'word'), 'event': a.get('event'), 'level': a['level'], 'word': a['word'], 'pic': a['pic'],
        'desc': a['desc'], 'quizPics': [q for q in a.get('quiz', []) if q != a['pic']], 'files': {'story': 'story.jpg'}}
json.dump(post, open(os.path.join(out, 'post.json'), 'w'), ensure_ascii=False, indent=1)
print('Đã chuẩn bị', slug)
