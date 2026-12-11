"""Dibuja el logo de FollowLog (lupa con persona, gris) y genera .png y .ico."""
"""Dibuja el logo de FollowLog (lupa con persona, gris) y genera .png y .ico. Uso: python instalador\dibujar_logo.py icono\followlog"""
from PIL import Image, ImageDraw
out = sys.argv[1]
S = 2048; k = S / 512
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
# fondo: cuadrado redondeado con degradado vertical gris
grad = Image.new("RGBA", (S, S))
gd = ImageDraw.Draw(grad)
top, bot = (0x2c, 0x2c, 0x31), (0x1c, 0x1c, 0x20)
for y in range(S):
    t = y / (S - 1)
    gd.line([(0, y), (S, y)], fill=tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,))
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([20 * k, 20 * k, 492 * k, 492 * k], radius=118 * k, fill=255)
img.paste(grad, (0, 0), mask)
d = ImageDraw.Draw(img)
W = (0xe8, 0xe8, 0xea, 255)
ox = oy = 16 * k
def P(x, y): return (ox + x * k, oy + y * k)
# aro de la lupa
cx, cy, r, sw = 222, 222, 112, 34
d.ellipse([P(cx - r - sw / 2, cy - r - sw / 2), P(cx + r + sw / 2, cy + r + sw / 2)], fill=W)
d.ellipse([P(cx - r + sw / 2, cy - r + sw / 2), P(cx + r - sw / 2, cy + r - sw / 2)], fill=(0, 0, 0, 0))
# recupera el fondo dentro del aro
inner = Image.new("L", (S, S), 0)
ImageDraw.Draw(inner).ellipse([P(cx - r + sw / 2, cy - r + sw / 2), P(cx + r - sw / 2, cy + r - sw / 2)], fill=255)
img.paste(grad, (0, 0), inner)
d = ImageDraw.Draw(img)
# mango con puntas redondas
hw = 46
import math
ux, uy = (392 - 305) / math.hypot(87, 87), (392 - 305) / math.hypot(87, 87)
nx, ny = -uy * hw / 2, ux * hw / 2   # mango como rectangulo girado + puntas redondas
d.polygon([P(305 + nx, 305 + ny), P(392 + nx, 392 + ny), P(392 - nx, 392 - ny), P(305 - nx, 305 - ny)], fill=W)
for (x, y) in ((305, 305), (392, 392)):
    d.ellipse([P(x - hw / 2, y - hw / 2), P(x + hw / 2, y + hw / 2)], fill=W)
# persona: cabeza + hombros
d.ellipse([P(222 - 36, 186 - 36), P(222 + 36, 186 + 36)], fill=W)
pts = []
def bez(p0, p1, p2, p3, n=60):
    for i in range(n + 1):
        t = i / n; u = 1 - t
        yield (u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0], u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1])
pts += list(bez((152, 292), (152, 244), (186, 230), (222, 230)))
pts += list(bez((222, 230), (258, 230), (292, 244), (292, 292)))
d.polygon([P(x, y) for x, y in pts], fill=W)
final = img.resize((512, 512), Image.LANCZOS)
final.save(out + ".png")
final.save(out + ".ico", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (24, 24), (16, 16)])
print("ok")
