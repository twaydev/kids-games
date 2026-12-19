// Giọng đọc từ máy chủ (/tts): game tải mp3 bằng fetch rồi phát từ blob (nhanh hơn <audio> tự tải trên iPhone),
// lưu vào Cache Storage để lần sau phát ngay, và tải trước câu "Nghe đáp án" khi câu hỏi hiện ra.
// Fixtures trả /tts 404; ở đây đè lại để trả một đoạn wav ngắn thật.
import { test, expect } from './fixtures.mjs';
import { openGame } from './helpers.mjs';

// WAV 16-bit mono 8 kHz, 0,4 giây tiếng bíp nhỏ
function wav() {
  const sr = 8000, n = sr * 0.4, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i * 0.3)), 44 + i * 2);
  return b;
}

async function serveTts(context) {
  const hits = [];
  await context.route(/^https:\/\/sync\.tway\.dev\/tts\?/, route => {
    const t = new URL(route.request().url()).searchParams.get('t');
    hits.push(t);
    return route.fulfill({ status: 200, body: wav(), headers: { 'content-type': 'audio/wav', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-tts-engine', 'x-tts-engine': 'kokoro' } });
  });
  // Ghi lại mọi lần <audio> phát (src, tốc độ) vào window.__played
  await context.addInitScript(() => {
    window.__played = [];
    const pl = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (!String(this.src).startsWith('data:')) window.__played.push({ src: this.src, rate: this.playbackRate }); return pl.call(this); };
  });
  return hits;
}
const played = page => page.evaluate(() => window.__played);

test('server voice: plays from a blob, kept in memory and Cache Storage, no device voice', async ({ page, context }) => {
  const hits = await serveTts(context);
  await openGame(page);
  await page.evaluate(() => say('Hello there'));
  await expect.poll(() => played(page)).toHaveLength(1);
  const [p0] = await played(page);
  expect(p0.src).toMatch(/^blob:/);
  expect(hits).toEqual(['Hello there']);
  expect(p0.rate).toBe(1); // Kokoro đã đọc chậm sẵn: không giảm thêm
  // Câu thứ hai giống hệt: lấy từ bộ nhớ, không gọi máy chủ
  await page.evaluate(() => say('Hello there'));
  await expect.poll(() => played(page)).toHaveLength(2);
  expect(hits.length).toBe(1);
  // Mở lại trang: lấy từ Cache Storage
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('tts-v4')).keys()).length)).toBe(1);
  await openGame(page);
  await page.evaluate(() => say('Hello there'));
  await expect.poll(() => played(page)).toHaveLength(1);
  expect((await played(page))[0].src).toMatch(/^blob:/);
  expect(hits.length).toBe(1);
  expect(await page.evaluate(() => window.__said)).toEqual([]);
});

test('server voice: a newer sentence wins over one still loading; ttsPre loads without playing', async ({ page, context }) => {
  const hits = await serveTts(context);
  await openGame(page);
  await page.evaluate(() => { ttsPre('The answer is blue.'); });
  await expect.poll(() => hits).toEqual(['The answer is blue.']);
  await page.waitForTimeout(300);
  expect(await played(page)).toEqual([]);
  // Hai câu liền nhau: câu đầu còn đang tải thì bị bỏ, chỉ câu sau được phát
  await page.evaluate(() => { say('First one'); say('The answer is blue.'); });
  await expect.poll(() => played(page)).toHaveLength(1);
  await page.waitForTimeout(800);
  expect(await played(page)).toHaveLength(1);
  expect(hits).toEqual(['The answer is blue.', 'First one']);
  expect(await page.evaluate(() => window.__said)).toEqual([]);
});

// iOS hiện trình phát "tway.dev" ở màn hình khoá nếu thẻ audio còn giữ file hoặc còn đường âm thanh mở sau khi rời game
test('server voice: thẻ audio nhả file khi đọc xong và khi rời game (không để lại trình phát ở màn hình khoá)', async ({ page, context }) => {
  await serveTts(context);
  await openGame(page);
  await page.evaluate(() => say('Hello there'));
  await expect.poll(() => played(page)).toHaveLength(1);
  // đọc xong (đoạn wav 0,4 giây): không còn src
  await expect.poll(() => page.evaluate(() => ttsEl().hasAttribute('src')), { timeout: 15_000 }).toBe(false);
  // đang đọc dở mà trang bị ẩn (khoá máy, chuyển app): dừng và nhả ngay
  await page.evaluate(() => say('The answer is blue.'));
  await expect.poll(() => played(page)).toHaveLength(2);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect.poll(() => page.evaluate(() => ttsEl().hasAttribute('src') || !ttsEl().paused)).toBe(false);
  // quay lại thì đọc được tiếp
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); say('Hello there'); });
  await expect.poll(() => played(page)).toHaveLength(3);
  expect(await page.evaluate(() => window.__said)).toEqual([]);
});
