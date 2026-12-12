# Пикселизация: большая картинка → честный пиксель-арт (уменьшение, порог альфы, палитра, контур).
from PIL import Image, ImageFilter
import numpy as np

def crop_alpha(im):
    bb = im.getbbox()
    return im.crop(bb) if bb else im

def pixelize(im, h, colors=20, outline=(22, 16, 28), w=None, sharpen=True):
    """im RGBA → высота h px (ширина по пропорции или w)."""
    im = crop_alpha(im.convert('RGBA'))
    if w is None: w = max(1, round(im.width * h / im.height))
    # предварительное размытие уменьшает «шум» при сильном сжатии
    small = im.resize((w, h), Image.BOX)
    if sharpen: small = small.filter(ImageFilter.UnsharpMask(radius=1, percent=60, threshold=2))
    a = np.array(small)
    alpha = a[..., 3] > 110
    rgb = Image.fromarray(a[..., :3]).quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    out = np.zeros((h, w, 4), np.uint8)
    out[..., :3] = np.array(rgb); out[..., 3] = np.where(alpha, 255, 0)
    if outline:
        m = alpha
        pad = np.pad(m, 1)
        nb = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
        edge = nb & ~m
        out[edge] = (*outline, 255)
    return Image.fromarray(out, 'RGBA')

def pad_to(im, W, H, footY):
    """Ставит фигуру по центру кадра W×H ногами на строку footY."""
    c = Image.new('RGBA', (W, H))
    x = (W - im.width) // 2
    y = footY + 1 - im.height
    c.alpha_composite(im, (x, max(0, y)) if y >= 0 else (x, 0))
    return c

def chibi(im, head_h=13, body_h=18, head_frac=0.36, colors=22, view='front', eyes=True, eye_y=0.62, eye_dx=2, eye_col=(30, 20, 34), widen=1.0):
    """Фигура с крупной головой (как в Paper Lily): голова и тело пикселизуются отдельно."""
    im = crop_alpha(im.convert('RGBA'))
    cut = round(im.height * head_frac)
    head = pixelize(im.crop((0, 0, im.width, cut)), head_h, colors, outline=None)
    bsrc = im.crop((0, cut, im.width, im.height))
    body = pixelize(bsrc, body_h, colors, outline=None, w=max(1, round(bsrc.width * body_h / bsrc.height * widen)))
    # тело уже, чем голова в масштабе: ширина тела по своей пропорции
    W = max(head.width, body.width) + 2
    H = head_h + body_h + 2
    c = Image.new('RGBA', (W, H))
    c.alpha_composite(body, ((W - body.width) // 2, 1 + head_h - 1))
    c.alpha_composite(head, ((W - head.width) // 2, 1))
    a = np.array(c)
    if eyes and view != 'back':
        hx0 = (W - head.width) // 2
        cx = hx0 + head.width // 2
        ey = 1 + round(head_h * eye_y)
        xs = [cx - eye_dx - 1, cx + eye_dx] if view == 'front' else [cx + eye_dx + 1]
        eh = 2 if head_h < 20 else 3
        ew = 1 if head_h < 20 else 2
        for x0 in xs:
          for x in range(x0, x0 + ew):
            for y in range(ey, ey + eh):
                if 0 <= x < W and a[y, x, 3]: a[y, x] = (*eye_col, 255)
    m = a[..., 3] > 0
    pad = np.pad(m, 1)
    nb = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    a[nb & ~m] = (22, 16, 28, 255)
    return Image.fromarray(a, 'RGBA')
