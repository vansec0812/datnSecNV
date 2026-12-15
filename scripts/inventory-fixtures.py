"""Rebuild synthetic calibration cards and local WebM clips. Requires qrcode, Pillow, imageio-ffmpeg."""
from pathlib import Path
from math import sin, cos
import os
import qrcode
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont, ImageFilter

out = Path(__file__).resolve().parents[1] / 'apps/web/public/the-kiem-ke'
out.mkdir(exist_ok=True)
fonts = Path(os.environ.get('WINDIR', 'C:/Windows')) / 'Fonts'
def font(size, bold=False):
    filename = fonts / ('arialbd.ttf' if bold else 'arial.ttf')
    return ImageFont.truetype(str(filename) if filename.exists() else ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'),size)

def card(index, blurred=False):
    code = f'A0{index}'
    image = Image.new('RGB', (560, 276), '#fcfbf5')
    draw = ImageDraw.Draw(image)
    draw.rectangle((0,0,559,275), outline='#254639', width=3)
    draw.text((34,20),'VỀ NHÀ    /    KHU A',fill='#264b41',font=font(18,True))
    draw.text((526,20),'THẺ MÔ PHỎNG',anchor='ra',fill='#597264',font=font(18))
    qr = qrcode.QRCode(box_size=8, border=0,version=1,error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data('VN-DEMO:'+code)
    qr.make(fit=False)
    image.paste(qr.make_image().convert('RGB'), (34,72))
    label=Image.new('RGB',(288,136),'white')
    ImageDraw.Draw(label).text((144,68),code,anchor='mm',font=font(94,True),fill='#102c25')
    if blurred:
        label=label.filter(ImageFilter.GaussianBlur(12))
    image.paste(label,(244,88))
    return image

for i in range(1,7):
    card(i).save(out/f'A0{i}.png')

def clip(name, positions):
    stream=imageio_ffmpeg.write_frames(str(out/(name+'.webm')), (768,432), fps=12, codec='libvpx',
        pix_fmt_in='rgb24', pix_fmt_out='yuv420p',quality=None,bitrate='900k',macro_block_size=16,
        output_params=['-deadline','good','-cpu-used','5','-threads','2'], ffmpeg_log_level='error')
    stream.send(None)
    for k,index in enumerate(positions):
        paper=card(abs(index),index<0)
        for j in range(32):
            stage=Image.new('RGB',(768,432),'#193f36')
            draw=ImageDraw.Draw(stage)
            for x in range(0,768,32):
                draw.line((x,0,x,432),fill='#1d433a')
            draw.text((30,20),'KHU A     /     TUYẾN 01',font=font(16,True),fill='#dce7df')
            draw.text((738,20),f'{k+1:02}   /   {len(positions):02}',anchor='ra',font=font(16),fill='white')
            x=104+int(11*sin(j*.2+k))
            y=80+int(6*cos(j*.27+k))
            if j<4: x+=int((4-j)*180)
            if j>=28: x-=int((j-27)*180)
            stage.paste(paper,(x,y))
            draw.line((30,399,738,399),fill='#51786a',width=3)
            draw.line((30,399,30+int(708*(k*32+j+1)/(len(positions)*32)),399),fill='#e7c88b',width=3)
            stream.send(stage.tobytes())
    stream.close()

clip('luot-dau',[1,2,-3,2,4,5])
clip('quet-bu',[3,6])
