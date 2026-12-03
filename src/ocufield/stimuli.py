from math import acos, atan2, ceil, cos, floor, hypot, pi, radians, sin, tan
from functools import lru_cache
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from pyglet import gl

from .logic import ANSWERS, AXES, CENTER_CHOICES, SLOTS, VEHICLE_HEIGHT, VEHICLE_WIDTH, stage_dimensions

SUPERSAMPLE = 4


def quadratic(start, control, end):
    return [
        tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c for a, b, c in zip(start, control, end))
        for t in np.linspace(0, 1, 33)[1:]
    ]


def arc(x, y, radius, start, end):
    return [(x + radius * cos(a), y + radius * sin(a)) for a in np.linspace(start, end, 129)]


def rounded_polygon(points, radius):
    outline = []
    for index, (x, y) in enumerate(points):
        prev = points[index - 1]
        following = points[(index + 1) % len(points)]
        a = (prev[0] - x, prev[1] - y)
        b = (following[0] - x, following[1] - y)
        a = (a[0] / hypot(*a), a[1] / hypot(*a))
        b = (b[0] / hypot(*b), b[1] / hypot(*b))
        angle = acos(a[0] * b[0] + a[1] * b[1])
        length = radius / tan(angle / 2)
        cx, cy = x + (a[0] + b[0]) * length / (1 + cos(angle)), y + (a[1] + b[1]) * length / (1 + cos(angle))
        start = atan2(y + a[1] * length - cy, x + a[0] * length - cx)
        outline.extend(arc(cx, cy, radius, start, start + pi - angle))
    return outline


FRONT = [
    (51, 1.5), *quadratic((51, 1.5), (55.5, 1.5), (57.8, 6.5)), (71.5, 38.5),
    *quadratic((71.5, 38.5), (73.5, 43.5), (68, 44.5)),
    *arc(54.5, 44.5, 12, 0, -pi), (42.5, 46), (29.5, 46),
    *arc(17.5, 44.5, 12, 0, -pi),
]
CAR_ROOF_LINE = [(14.2, 6.5), *quadratic((14.2, 6.5), (16.5, 1.5), (21, 1.5))]
CAR_REAR = [*quadratic((5.5, 44.5), (-1.5, 43.5), (0.5, 38.5)), *CAR_ROOF_LINE]
TRUCK_REAR = [
    *quadratic((5.5, 44.5), (-1.5, 43.5), (0.5, 38.5)), (3.5, 31.5), (37.5, 31.5), (37.5, 3.5),
    *quadratic((37.5, 3.5), (37.5, 1.5), (39.5, 1.5)),
]
VEHICLE_BODY = {'car': [(21, 1.5), *FRONT, *CAR_REAR], 'truck': [(38.8, 1.5), *FRONT, *TRUCK_REAR]}
LEFT_WINDOW = rounded_polygon([(21, 5.5), (33.2, 5.5), (33.2, 21.5), (15, 21.5)], 3.5)
RIGHT_WINDOW = rounded_polygon([(38.8, 5.5), (51, 5.5), (57, 21.5), (38.8, 21.5)], 3.5)
WHEELS = [arc(x, 44.5, 8.5, 0, 2 * pi) for x in (17.5, 54.5)]
CHOICE_BODY = {
    'car': [(21, 1.5), *FRONT, (4.5, 44.5),
            *quadratic((4.5, 44.5), (-1.5, 43.5), (0.5, 38.5)), *CAR_ROOF_LINE],
    'truck': VEHICLE_BODY['truck'],
}
CHOICE_LEFT_WINDOW = [
    (24.5, 5.5), (30.2, 5.5), *quadratic((30.2, 5.5), (33.2, 5.5), (33.2, 8.5)),
    (33.2, 18.5), *quadratic((33.2, 18.5), (33.2, 21.5), (30.2, 21.5)),
    (17.5, 21.5), *quadratic((17.5, 21.5), (14.5, 21.5), (15.5, 18.5)),
    (20, 8.5), *quadratic((20, 8.5), (21, 5.5), (24.5, 5.5)),
]
CHOICE_RIGHT_WINDOW = [
    (41.8, 5.5), (47.5, 5.5), *quadratic((47.5, 5.5), (51, 5.5), (52, 8.5)),
    (56.5, 18.5), *quadratic((56.5, 18.5), (57.5, 21.5), (54.5, 21.5)),
    (41.8, 21.5), *quadratic((41.8, 21.5), (38.8, 21.5), (38.8, 18.5)),
    (38.8, 8.5), *quadratic((38.8, 8.5), (38.8, 5.5), (41.8, 5.5)),
]


def paint(image, shapes):
    points = [point for shape, _ in shapes for point in shape]
    left = max(0, floor(min(x for x, _ in points)))
    top = max(0, floor(min(y for _, y in points)))
    right = min(image.width, ceil(max(x for x, _ in points)))
    bottom = min(image.height, ceil(max(y for _, y in points)))
    if right <= left or bottom <= top:
        return
    size = (right - left, bottom - top)
    patch = Image.new('RGBA', tuple(d * SUPERSAMPLE for d in size))
    draw = ImageDraw.Draw(patch)
    for shape, color in shapes:
        points = [((x - left) * SUPERSAMPLE - 0.5, (y - top) * SUPERSAMPLE - 0.5) for x, y in shape]
        draw.polygon(points, color)
    patch = patch.resize(size, Image.Resampling.BOX)
    image.paste(patch, (left, top), patch.getchannel('A'))


def gray(level):
    return (level, level, level, 255)


def vehicle(image, x, y, target, scale, background, *, choice=False, color=(255, 255, 255)):
    body, left, right = ((CHOICE_BODY, CHOICE_LEFT_WINDOW, CHOICE_RIGHT_WINDOW)
                         if choice else (VEHICLE_BODY, LEFT_WINDOW, RIGHT_WINDOW))
    parts = [(body[target], color), (right, gray(background))]
    if target == 'car':
        parts.append((left, gray(background)))
    parts.extend((wheel, color) for wheel in WHEELS)
    paint(image, [
        ([(x + (a - VEHICLE_WIDTH / 2) * scale, y + (b - VEHICLE_HEIGHT / 2) * scale)
          for a, b in path], color)
        for path, color in parts
    ])


def square(x, y, size):
    h = size / 2
    return [(x - h, y - h), (x + h, y - h), (x + h, y + h), (x - h, y + h)]


def center_box(image, x, y, size, border, background):
    paint(image, [(square(x, y, size), gray(255)), (square(x, y, size - border * 2), gray(background))])


def triangle(image, x, y, width, height, stroke, background, intensity):
    half = width / 2
    slope = hypot(half, height)

    def outline(offset):
        edge = half + offset * (slope + half) / height
        top = y - height / 2 - offset
        return [(x - edge, top), (x + edge, top), (x, y + height / 2 + offset * slope / half)]

    shapes = [(outline(stroke / 2), gray(intensity))]
    inside = outline(-stroke / 2)
    if inside[0][0] < inside[1][0] and inside[0][1] < inside[2][1]:
        shapes.append((inside, gray(background)))
    paint(image, shapes)


def trial_images(size, geometry, background, vehicles, target_slot, distractors, *,
                 peripheral="car", color=(255, 255, 255), intensity=255):
    fixation = Image.new('L', size, background)
    metric = stage_dimensions(*size, geometry)
    cx, cy = (d / 2 for d in size)
    scale = metric['vehicleScale']
    box_size = metric['centerBoxSize']
    if len(vehicles) == 2:
        box_size = max(box_size, (2 * VEHICLE_HEIGHT + 10) * scale + 2 * metric['centerBoxBorder'])
    center_box(fixation, cx, cy, box_size, metric['centerBoxBorder'], background)
    stimulus = fixation.convert('RGB') if color != (255, 255, 255) else fixation.copy()
    for index, target in enumerate(vehicles):
        offset = (index - (len(vehicles) - 1) / 2) * (VEHICLE_HEIGHT + 4) * scale
        vehicle(stimulus, cx, cy + offset, target, scale, background)
    if target_slot is not None:
        for slot in SLOTS:
            if slot != target_slot and not distractors:
                continue
            angle = radians(slot.angleDeg)
            radius = metric['radii'][slot.ring]
            x, y = cx + cos(angle) * radius, cy + sin(angle) * radius
            if slot == target_slot:
                vehicle(stimulus, x, y, peripheral, scale, background, color=color)
            else:
                triangle(stimulus, x, y, metric['distractorWidth'], metric['distractorHeight'],
                         metric['distractorStroke'], background, intensity)
    return fixation, stimulus


def noise_image(size, rng):
    pixels = rng.integers(0, 2, size[::-1], dtype=np.uint8) * 255
    return Image.fromarray(pixels)


@lru_cache(maxsize=1)
def font_path():
    if sys.platform == 'win32':
        candidates = [Path(os.environ['WINDIR']) / 'Fonts' / 'msjhbd.ttc']
    elif sys.platform == 'darwin':
        candidates = [Path('/System/Library/Fonts') / name for name in
                      ('PingFang.ttc', 'Hiragino Sans GB.ttc', 'STHeiti Medium.ttc')]
    else:
        candidates = []
        try:
            match = subprocess.check_output(['fc-match', '-f', '%{file}', 'Noto Sans CJK TC:bold'], text=True)
            if 'cjk' in Path(match).name.lower():
                candidates.append(Path(match))
        except (OSError, subprocess.CalledProcessError):
            pass
        candidates.extend(Path('/usr/share/fonts/opentype/noto') / name for name in
                          ('NotoSansCJK-Bold.ttc', 'NotoSansCJK-Regular.ttc'))
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise RuntimeError('找不到顯示中文刺激所需的字型，請安裝繁體中文字型。')


def font(size):
    return ImageFont.truetype(str(font_path()), max(10, round(min(size) * .035)))


def lines(image, captions, x, y, color='white', anchor='mm'):
    draw = ImageDraw.Draw(image)
    face = font(image.size)
    for index, text in enumerate(captions):
        draw.text((x, y + index * min(image.size) * .055), text, font=face, anchor=anchor, fill=color)


def button(image, x, y, width, height, text):
    l, t, r, b = x - width / 2, y - height / 2, x + width / 2, y + height / 2
    draw = ImageDraw.Draw(image)
    draw.rectangle((l, t, r, b), fill=(192, 192, 192))
    for i in range(3):
        draw.line((l+i, t+i, r-i, t+i, r-i, b-i), fill=(248, 248, 255))
        draw.line((r-i, b-i, l+i, b-i, l+i, t+i), fill=(105, 105, 105))
    lines(image, [text], x, y, 'black')
    return l, t, r, b


def message_image(size, captions, choices=('繼續',), background='blue'):
    image = Image.new('RGB', size, background)
    w, h = size
    base = min(size)
    lines(image, captions, w / 2, h / 2 - (len(captions) + 1) * base * .0275)
    y = h / 2 + (len(captions) + 1) * base * .0275 + base * .065
    boxes = [button(image, w / 2 + (i - (len(choices)-1)/2) * base * .28, y,
                    base * .22, base * .09, text) for i, text in enumerate(choices)]
    return image, boxes


def review_example(stimulus, target, peripheral):
    image = stimulus.convert('RGB')
    w, h = image.size
    base = min(image.size)
    captions = [f'這是「{ANSWERS[target]}」的範例。', '請仔細看這個物體。']
    if peripheral:
        captions.append('請注意方框外的物體。')
    lines(image, captions, w / 2, h * .69, 'yellow')
    return image, [button(image, w - base * .14, h - base * .065, base * .23, base * .09, '繼續')]


def response_images(size, mode='identify', review=False):
    width, height = size
    cx, cy = width / 2, height / 2
    base = min(size)
    central = Image.new('RGB', size)
    questions = dict(identify='白色方框內出現的是哪一個物體？', present_absent='方框內有出現物體嗎？',
                     same_different='兩個物體相同還是不同？')
    if review:
        lines(central, ['每次呈現後，', '您將會被問到下列問題。'], cx, cy - base * .34, 'yellow')
    lines(central, [questions[mode]], cx, cy - base * .13)
    hits = []
    for index, key in enumerate(CENTER_CHOICES[mode]):
        x = cx + (index - .5) * base * .33
        if mode == 'identify':
            box = (x-base*.15, cy-base*.06, x+base*.15, cy+base*.06)
            ImageDraw.Draw(central).rounded_rectangle(box, radius=8, outline='white', width=2)
            vehicle(central, x, cy, key, base * .11 / VEHICLE_WIDTH, 0, choice=True)
        else:
            box = button(central, x, cy, base * .3, base * .12, ANSWERS[key])
        hits.append(box)
    axis_pad = Image.new('RGB', size)
    draw = ImageDraw.Draw(axis_pad)
    axis_hits = []
    for axis in AXES:
        angle = radians(-90 + axis * 45)
        x, y = cx + cos(angle) * base * .44, cy + sin(angle) * base * .44
        draw.line((cx, cy, x, y), fill='white')
        axis_hits.append(button(axis_pad, x, y, base * .09, base * .09, str(axis+1)))
    center_box(axis_pad, cx, cy, base * .10, 2, 0)
    lines(axis_pad, ['周邊物體出現在', '哪一條輻射線上？'], base*.02, base*.04, anchor='lm')
    if review:
        hits = axis_hits = [(0, 0, width, height)]
    return (central, hits), (axis_pad, axis_hits)


class FrameTexture:
    def __init__(self, image):
        self.texture = gl.GLuint()
        gl.glGenTextures(1, self.texture)
        self.display_list = gl.glGenLists(1)
        if not self.texture.value or not self.display_list:
            self.close()
            raise RuntimeError('無法建立刺激畫面紋理')
        try:
            self.upload(image)
        except Exception:
            self.close()
            raise

    def upload(self, image):
        target = gl.GL_TEXTURE_2D
        gl.glBindTexture(target, self.texture)
        gl.glPixelStorei(gl.GL_UNPACK_ALIGNMENT, 1)
        gl.glTexParameteri(target, gl.GL_TEXTURE_MIN_FILTER, gl.GL_NEAREST)
        gl.glTexParameteri(target, gl.GL_TEXTURE_MAG_FILTER, gl.GL_NEAREST)
        gl.glTexParameteri(target, gl.GL_TEXTURE_WRAP_S, gl.GL_CLAMP_TO_EDGE)
        gl.glTexParameteri(target, gl.GL_TEXTURE_WRAP_T, gl.GL_CLAMP_TO_EDGE)
        pixel_format, internal = (gl.GL_LUMINANCE, gl.GL_LUMINANCE8) if image.mode == 'L' else (gl.GL_RGB, gl.GL_RGB8)
        gl.glTexImage2D(target, 0, internal, *image.size, 0, pixel_format, gl.GL_UNSIGNED_BYTE, image.tobytes())
        gl.glBindTexture(target, 0)

        gl.glNewList(self.display_list, gl.GL_COMPILE)
        gl.glPushAttrib(gl.GL_ENABLE_BIT | gl.GL_TEXTURE_BIT | gl.GL_CURRENT_BIT)
        for option in (gl.GL_BLEND, gl.GL_DEPTH_TEST, gl.GL_DITHER, gl.GL_SCISSOR_TEST):
            gl.glDisable(option)
        gl.glEnable(target)
        gl.glBindTexture(target, self.texture)
        gl.glTexEnvi(gl.GL_TEXTURE_ENV, gl.GL_TEXTURE_ENV_MODE, gl.GL_REPLACE)
        gl.glMatrixMode(gl.GL_PROJECTION)
        gl.glPushMatrix()
        gl.glLoadIdentity()
        gl.glMatrixMode(gl.GL_MODELVIEW)
        gl.glPushMatrix()
        gl.glLoadIdentity()
        gl.glBegin(gl.GL_QUADS)
        for u, v in ((0, 0), (0, 1), (1, 1), (1, 0)):
            gl.glTexCoord2i(u, v)
            gl.glVertex2i(2 * u - 1, 1 - 2 * v)
        gl.glEnd()
        gl.glPopMatrix()
        gl.glMatrixMode(gl.GL_PROJECTION)
        gl.glPopMatrix()
        gl.glMatrixMode(gl.GL_MODELVIEW)
        gl.glPopAttrib()
        gl.glEndList()
        self.draw()
        gl.glFinish()

    def draw(self):
        gl.glCallList(self.display_list)

    def close(self):
        if self.display_list:
            gl.glDeleteLists(self.display_list, 1)
        if self.texture.value:
            gl.glDeleteTextures(1, self.texture)
