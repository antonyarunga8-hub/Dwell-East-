"""Generates the original Dwell East app icon/splash PNGs (geometric house mark) without external dependencies.
Usage: python gen-app-icons.py <output-dir>"""
import struct, sys, zlib, os

GREEN = (0x16, 0x4E, 0x45); IVORY = (0xF8, 0xF7, 0xF2); ORANGE = (0xF2, 0xA6, 0x5A); MINT = (0xC7, 0xE9, 0xD4)

def png(path, w, h, px):
    raw = b''.join(b'\x00' + bytes(px[y * w * 4:(y + 1) * w * 4]) for y in range(h))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

def render(size, bg, scale=1.0):
    w = h = size
    px = bytearray(w * h * 4)
    cx, cy, s = w / 2, h / 2, size * 0.30 * scale
    for y in range(h):
        for x in range(w):
            u, v = (x + 0.5 - cx) / s, (y + 0.5 - cy) / s
            col = bg
            # house body
            if -0.8 <= u <= 0.8 and 0.0 <= v <= 1.1: col = IVORY
            # roof (triangle)
            if -1.1 <= u <= 1.1 and -1.05 <= v <= 0.05 and v >= -1.05 + abs(u) * 0.95 - 0.0 and v <= 0.05: col = IVORY
            # door
            if -0.22 <= u <= 0.22 and 0.45 <= v <= 1.1: col = MINT
            # sun
            if (u - 1.05) ** 2 + (v + 1.15) ** 2 <= 0.28 ** 2: col = ORANGE
            a = 0 if col is None else 255
            c = col or (0, 0, 0)
            i = (y * w + x) * 4
            px[i:i + 4] = bytes((c[0], c[1], c[2], a))
    return px

out = sys.argv[1] if len(sys.argv) > 1 else '.'
os.makedirs(out, exist_ok=True)
png(os.path.join(out, 'icon.png'), 1024, 1024, render(1024, GREEN))
png(os.path.join(out, 'adaptive-icon.png'), 1024, 1024, render(1024, None, 0.7))
png(os.path.join(out, 'splash.png'), 512, 512, render(512, None, 1.0))
png(os.path.join(out, 'favicon.png'), 64, 64, render(64, GREEN))
print('icons written to', out)
