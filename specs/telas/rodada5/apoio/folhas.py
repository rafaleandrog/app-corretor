# Folhas de contato rotuladas: python3 folhas.py <pasta> <prefixo saída> <largura de cada> <colunas> <altura max> <nomes...>
import sys, os
from PIL import Image, ImageDraw
pasta, pref, larg, cols, maxh, *nomes = sys.argv[1:]
larg, cols, maxh = int(larg), int(cols), int(maxh)
ims = []
for n in nomes:
    p = f'{pasta}/R5-{n}.png'
    if not os.path.exists(p): print('falta', n); continue
    i = Image.open(p).convert('RGB'); k = larg / i.width
    j = i.resize((larg, int(i.height * k)))
    if j.height > maxh: j = j.crop((0, 0, larg, maxh))
    c = Image.new('RGB', (larg, j.height + 22), (255, 255, 255)); c.paste(j, (0, 22))
    ImageDraw.Draw(c).text((6, 5), n + (' (cortada)' if i.height * k > maxh else ''), fill=(0, 0, 0)); ims.append(c)
linhas = [ims[k:k + cols] for k in range(0, len(ims), cols)]
H = sum(max(i.height for i in l) + 8 for l in linhas)
f = Image.new('RGB', (cols * (larg + 8), H), (110, 110, 110)); y = 0
for l in linhas:
    x = 0
    for i in l: f.paste(i, (x, y)); x += larg + 8
    y += max(i.height for i in l) + 8
f.save(pref + '.png'); print(pref, f.size)
