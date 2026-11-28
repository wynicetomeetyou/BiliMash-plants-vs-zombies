import math
import wave
from array import array
from pathlib import Path

from PIL import Image, ImageDraw


def canvas(width=96, height=96):
    image = Image.new('RGBA', (width, height))
    return image, ImageDraw.Draw(image)


def save(image, file):
    file.parent.mkdir(parents=True, exist_ok=True)
    if file.suffix == '.jpg':
        image.convert('RGB').save(file, quality=88, optimize=True)
    else:
        image.save(file, optimize=True)


def gradient(width, height, top, bottom):
    image, draw = canvas(width, height)
    for y in range(height):
        t = y / max(height - 1, 1)
        draw.line((0, y, width, y), fill=tuple(round(a+(b-a)*t) for a,b in zip(top,bottom)))
    return image, draw


def icons(directory, symbol, background, line, detail):
    image, draw = canvas(256, 256)
    draw.rounded_rectangle((9, 9, 246, 246), 56, fill=background, outline=line, width=10)
    draw.rounded_rectangle((24, 24, 231, 231), 43, outline=detail, width=3)
    image.alpha_composite(symbol.resize((180,180),Image.Resampling.LANCZOS),(38,38))
    for size in (16,32,48,128):
        save(image.resize((size,size),Image.Resampling.LANCZOS),directory / f'icon{size}.png')


def write_wave(file, frames, rate):
    file.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(file), 'wb') as output:
        output.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        output.writeframes(array('h',(int(32767*max(-1,min(1,v))) for v in frames)).tobytes())


def tune(file, melody, chords, beat=.43, rate=22050):
    count=round(beat*len(melody)*rate)
    samples=[0.0]*count
    def add(start, midi, length, volume, color):
        frequency=440*2**((midi-69)/12)
        for i in range(round(length*rate)):
            t=i/rate
            env=min(1,t/.016)*math.exp(-3.4*t/length)*min(1,(length-t)/.05)
            phase=2*math.pi*frequency*t
            tone=math.sin(phase)+color*math.sin(phase*2)+.08*math.sin(phase*3)
            samples[(round(start*rate)+i)%count]+=volume*env*tone
    for i,note in enumerate(melody):
        if note is not None:
            add(i*beat,note,beat*1.8,.18,.26)
            add((i+.52)*beat,note,beat*1.45,.025,.16)
        if i%2==0:
            chord=chords[(i//4)%len(chords)]
            add(i*beat,chord[(i//2)%len(chord)],beat*2.4,.095,.1)
    write_wave(file,samples,rate)

