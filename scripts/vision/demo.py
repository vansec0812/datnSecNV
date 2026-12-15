"""Generate anonymous, QR-free video fixtures. Independent of the training generator."""
from pathlib import Path
from math import sin,cos,pi
import os
import random

import imageio_ffmpeg
from PIL import Image,ImageDraw,ImageFont,ImageFilter

folder=Path(__file__).resolve().parents[2]/"apps/web/public/the-kiem-ke"
fonts=Path(os.environ.get("WINDIR","C:/Windows"))/"Fonts"
rng=random.Random(578)

def font(size):
    face=fonts/"timesbd.ttf"
    return ImageFont.truetype(str(face) if face.exists() else "DejaVuSerif-Bold.ttf",size)

def landscape():
    bg=Image.new("RGB",(768,432),"#c8dfd9")
    d=ImageDraw.Draw(bg)
    d.rectangle((0,194,768,432),fill="#869459")
    d.polygon([(430,194),(485,194),(680,432),(355,432)],fill="#c6bca3")
    for x in range(-40,830,58):
        y=rng.randrange(155,240)
        d.rectangle((x,0,x+15,y),fill="#645841")
        for _ in range(80):
            px=x+rng.randrange(-75,75)
            py=rng.randrange(-30,120)
            radius=rng.randrange(10,35)
            d.ellipse((px-radius,py-radius,px+radius,py+radius),rng.choice(["#264938","#658457","#556e4c","#4b6746","#a5ad65"]))
    for _ in range(1800):
        x,y=rng.randrange(768),rng.randrange(190,432)
        if 410-(y-190)*.25 < x < 490+(y-190)*.76:
            continue
        d.line((x,y,x+rng.randrange(-4,4),y-rng.randrange(2,16)),rng.choice(["#799157","#586f44","#b2b885"]),2)
    return bg.filter(ImageFilter.GaussianBlur(5))

def plaque(index):
    image=Image.new("RGBA",(264,336))
    d=ImageDraw.Draw(image)
    base,text,edge,accent=[
        ("#e8e1cc","#293933","#93876a","#a34125"),
        ("#27332f","#f3e7c7","#928766","#edc16c"),
        ("#dedfdb","#282d2b","#898f85","#943425")
    ][index]
    if index==0:
        d.ellipse((20,4,244,130),base,edge,3)
        d.rectangle((20,65,244,315),base)
    elif index==1:
        d.polygon([(20,43),(132,5),(244,43),(244,310),(20,310)],base,edge,3)
    else:
        d.rounded_rectangle((20,8,244,315),radius=20,fill=base,outline=edge,width=3)
    d.rectangle((21,72,243,310),base)
    d.rectangle((32,68,232,302),outline=edge,width=2)
    pts=[(132+sin(i*pi/5)*r,41-cos(i*pi/5)*r) for i,r in enumerate([20,8]*5)]
    d.polygon(pts,accent)
    for y,size,label in [(97,24,"LIỆT SĨ"),(146,27,["BIA MẪU","TƯ LIỆU","MÔ PHỎNG"][index]),(191,21,"TƯỞNG NIỆM"),(244,18,"KHU THỬ NGHIỆM")]:
        d.text((132,y),label,font=font(size),fill=text,anchor="mm")
    d.line((99,218,165,218),edge,width=2)
    d.rectangle((8,306,256,321),fill=base,outline=edge,width=2)
    d.rectangle((0,321,263,335),fill=edge)
    return image

def main():
    bg=landscape()
    clip=imageio_ffmpeg.write_frames(str(folder/"bia-mo-phong.webm"),(768,432),fps=12,
        codec="libvpx",pix_fmt_in="rgb24",pix_fmt_out="yuv420p",quality=None,
        bitrate="800k",output_params=["-deadline","good","-threads","2"],ffmpeg_log_level="error")
    clip.send(None)
    for index,(start,h) in enumerate([(245,320),(474,284),(360,296)]):
        w=round(h*264/336)
        stone=plaque(index).resize((w,h),Image.Resampling.LANCZOS)
        for frame in range(54):
            image=bg.copy()
            if frame>=12:
                x=start-w//2+round(13*sin(frame*.13))
                y=378-h+round(3*cos(frame*.16))
                ImageDraw.Draw(image).ellipse((x-24,y+h-17,x+w+20,y+h+10),fill="#546440")
                image.paste(stone,(x,y),stone)
            clip.send(image.tobytes())
    clip.close()
    sample=bg.copy()
    first=plaque(0)
    sample.paste(first,(252,45),first)
    sample.save(folder/"bia-mau.png",optimize=True)

if __name__=="__main__":
    main()
