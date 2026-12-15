"""Reproducible, small HOG/MLP detector for the single upright headstone simulator.
Run with Python 3.12, NumPy 2.3 and Pillow. No network, camera or real records.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / "apps/web/src/features/inventory/stone-model.json"
RNG = np.random.default_rng(251216)
H, W = 64, 48
CELLS = (8, 6)
BINS = 6
N = 8 * 6 * BINS


def rand(a, b):
    return int(RNG.integers(a, b + 1))


def draw_example(positive):
    # 8 cells high with a one-cell margin surrounding the foreground object.
    color = rand(24, 220)
    scene = Image.new("L", (W, H), color)
    d = ImageDraw.Draw(scene)
    for i in range(rand(3, 30)):
        x, y = rand(-12, W), rand(-12, H)
        d.rectangle((x, y, x + rand(1, 32), y + rand(1, 25)), rand(5, 245))
    noise = rand(0, 12)
    if not positive and rand(0, 2) < 2:
        # Partial views, flat areas, distant foliage, horizons and offset
        # text panels dominate when sliding a window across a whole scene.
        kind=rand(0,5)
        if kind==0:
            d.rectangle((0,0,W,H), color)
        if kind<=2:
            for i in range(rand(1,22)):
                x,y=rand(-15,W),rand(-22,H)
                d.ellipse((x,y,x+rand(5,45),y+rand(4,30)),rand(20,230))
        if kind==3:
            for _ in range(rand(1,4)):
                x,y=rand(-14,W),rand(-16,H)
                d.rectangle((x,y,x+rand(4,39),y+rand(10,80)),rand(10,245))
        if kind==4:
            x,y=rand(-28,W),rand(-30,H)
            d.rectangle((x,y,x+62,y+41),rand(200,255))
            for i in range(rand(3,10)):
                a,b=x+rand(2,54),y+rand(5,20)
                d.rectangle((a,b,a+rand(1,8),b+rand(2,16)),rand(5,80))
        if kind==5:
            for _ in range(240):
                x,y=rand(0,W),rand(0,H)
                d.line((x,y,x+rand(-7,7),y+rand(-7,7)),rand(10,240),rand(1,3))
        scene=scene.filter(ImageFilter.GaussianBlur(RNG.uniform(.1,3.5)))
        return np.clip(np.asarray(scene) + RNG.normal(0, rand(0,5), (H, W)), 0, 255)
    left, top, right, bottom = rand(4, 10), rand(4, 11), rand(37, 43), rand(53, 59)
    cx = (left + right)//2
    stone, ink = rand(145, 250), rand(5, 110)
    if rand(0, 1):
        stone, ink = ink, stone
    kind = rand(0, 6)
    if not positive:
        # hard negatives: doors, notices, striped signs, QR-like panels and windows
        if kind <= 2:
            top, bottom = rand(-15, 7), rand(38, 72)
            left, right = rand(-10, 9), rand(36, 58)
        if kind == 3:
            top, bottom = rand(10, 18), rand(32, 46)
        d.rectangle((left, top, right, bottom), stone, ink, rand(1, 3))
        if kind == 4:
            d.line((cx, top, cx, bottom), ink, 2)
            d.line((left, 32, right, 32), ink, 2)
        if kind < 4:
            for y in range(top+4, bottom-1, rand(3, 7)):
                d.line((left+3, y, right-rand(3, 10), y), ink, rand(1, 2))
        if kind == 5:
            for _ in range(80):
                x, y = rand(9, 37), rand(15, 44)
                d.rectangle((x, y, x+2, y+2), ink)
    else:
        crown = rand(0, 9)
        side = top+crown
        if kind < 3:
            d.ellipse((left, top, right, top+2*crown+1), stone)
        else:
            d.polygon([(left, side), (cx, top), (right, side)], stone)
        d.rectangle((left, side, right, bottom), stone)
        if rand(0, 5):
            d.rectangle((left+2, side+1, right-2, bottom-2), outline=ink)
        emblem = side + rand(4, 7)
        if rand(0, 5):
            d.ellipse((cx-2, emblem-2, cx+2, emblem+2), ink)
        y = emblem+rand(4, 7)
        for i in range(rand(3, 7)):
            if y >= bottom-3:
                break
            half = rand(5, min(cx-left-3, 12))
            for x in range(cx-half, cx+half, 2):
                d.rectangle((x, y, x+rand(0, 1), y+rand(0, 2)), ink)
            y += rand(3, 6)
        d.rectangle((left-4, bottom-1, right+4, bottom+rand(1, 5)), stone, ink)
    scene = scene.rotate(rand(-6, 6), Image.Resampling.BILINEAR, fillcolor=color)
    if rand(0, 2):
        scene = scene.filter(ImageFilter.GaussianBlur(RNG.uniform(.1, 1.15)))
    return np.clip(np.asarray(scene)+RNG.normal(0, noise, (H,W)),0,255)


def hog(batch):
    x = batch.astype(np.float32)
    dx = x[:,1:-1,2:] - x[:,1:-1,:-2]
    dy = x[:,2:,1:-1] - x[:,:-2,1:-1]
    angle = (np.floor(np.arctan2(dy, dx) * BINS / np.pi + .5).astype(int) % BINS)
    mag = np.hypot(dx, dy)
    cell = np.arange(1,H-1)[:,None]//8*6+np.arange(1,W-1)[None,:]//8
    indices = np.arange(len(x))[:,None,None]*N + cell*BINS+angle
    h = np.bincount(indices.ravel(), mag.ravel(), minlength=len(x)*N).reshape(len(x),48,BINS)
    return (h / np.sqrt((h*h).sum(axis=2, keepdims=True)+160**2)).reshape(len(x),N).astype(np.float32)


def data(count):
    labels = np.arange(count)%3 == 0
    rows = []
    for base in range(0,count,100):
        examples = np.stack([draw_example(p) for p in labels[base:base+100]])
        rows.append(hog(examples))
    return np.concatenate(rows), labels.astype(np.float32)[:,None]


def sigmoid(z):
    return 1/(1+np.exp(-np.clip(z,-40,40)))


def main():
    x,y=data(19200)
    test,labels=data(1800)
    w = RNG.normal(0,.06,(N,12)).astype(np.float32)
    b = np.zeros((1,12),np.float32)
    v = RNG.normal(0,.2,(12,1)).astype(np.float32)
    c = np.zeros((1,1),np.float32)
    params=[w,b,v,c]
    moments=[np.zeros_like(p) for p in params]
    variances=[np.zeros_like(p) for p in params]
    for epoch in range(28):
        for idx in np.array_split(RNG.permutation(len(x)),150):
            inputs=x[idx]
            hidden=np.tanh(inputs@w+b)
            e=(sigmoid(hidden@v+c)-y[idx])/len(idx)
            delta=(e@v.T)*(1-hidden**2)
            grads=[inputs.T@delta+.0002*w, delta.sum(0,keepdims=True),hidden.T@e+.0002*v,e.sum(0,keepdims=True)]
            for p,g,m,s in zip(params,grads,moments,variances):
                m*=.9
                m+=.1*g
                s*=.999
                s+=.001*g*g
                p-=.003*m/(np.sqrt(s)+1e-7)
    probs=sigmoid(np.tanh(test@w+b)@v+c)
    threshold=.985
    print("Synthetic single-window holdout. TP FP FN TN")
    pred=probs>=threshold
    print(*(int(((pred==j)&(labels==k)).sum()) for j,k in [(1,1),(1,0),(0,1),(0,0)]))
    def flattened(a):
        return [round(float(i),6) for i in a.ravel()]
    # Row-major features then hidden units, as used by stoneDetector.ts.
    model={"version":"hog-mlp-v1","threshold":threshold,"weights":flattened(w),
           "bias":flattened(b),"output":flattened(v),"offset":float(c.item())}
    MODEL.write_text(json.dumps(model,separators=(",",":"))+"\n",encoding="utf8")


if __name__=="__main__":
    main()
