#!/usr/bin/env bash
# Đẩy ảnh, tiếng, video của bài học lên R2 (bucket dino-social, xem tại https://dino-media.tway.dev/<khoá>)
# rồi xoá bản trong kho mã. Khoá trên R2 = đường dẫn trong kho, vd articles/shampoo-la-gi/shampoo-la-gi.mp4
# Cần biến môi trường CLOUDFLARE_API_TOKEN (có quyền Workers R2 Storage: Edit) và CLOUDFLARE_ACCOUNT_ID.
set -euo pipefail
BUCKET="${R2_BUCKET:-dino-social}"
cd "$(dirname "$0")/../.."
mapfile -t FILES < <(find articles -type f \( -name '*.jpg' -o -name '*.mp3' -o -name '*.mp4' \) | sort)
[ "${#FILES[@]}" -eq 0 ] && { echo "Không có file media mới"; exit 0; }
for f in "${FILES[@]}"; do
  case "$f" in *.jpg) ct=image/jpeg;; *.mp3) ct=audio/mpeg;; *.mp4) ct=video/mp4;; esac
  echo "Đẩy $f"
  npx --yes wrangler@4 r2 object put "$BUCKET/$f" --file "$f" --content-type "$ct" \
    --cache-control "public, max-age=31536000, immutable" --remote >/dev/null
  # Kiểm tra file đã xem được trên tên miền công khai rồi mới xoá bản trong kho
  code=$(curl -s -o /dev/null -w '%{http_code}' -I "https://dino-media.tway.dev/$f")
  [ "$code" = 200 ] || { echo "Chưa xem được https://dino-media.tway.dev/$f (mã $code)"; exit 1; }
  git rm -q --cached "$f" 2>/dev/null || true
  rm -f "$f"
done
echo "Đã đẩy ${#FILES[@]} file lên R2"
