# Counts flashes on a render, after WCAG 2.3.1: python flash.py file.mp4 ...
# A flash is a rise and a fall of 10% or more in relative luminance whose dark side is
# under 0.8. More than three in a second at the same points is a risk where those points
# fill a quarter of any 341 x 256 px window of a 1024 px wide frame. Needs ffmpeg and numpy.
import os, subprocess, sys
import numpy as np
W, A, B = 128, 32, 43  # points 8 px apart; the window is 43 x 32 of them
for path in sys.argv[1:]:
    probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip().split(',')
    if len(probe) < 3: print(os.path.basename(path), 'not readable yet'); continue
    w, h, fps = int(probe[0]), int(probe[1]), eval(probe[2]); hh = round(W * h / w); n = round(fps)
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-vf', f'scale={W}:{hh}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    v = np.frombuffer(raw, np.uint8).reshape(-1, hh, W, 3) / 255
    lum = np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]
    last, way, turns = lum[0].copy(), np.zeros((hh, W)), []
    for f in lum:
        up, down = (f - last >= .1) & (last < .8), (last - f >= .1) & (f < .8)
        turns.append((up & (way <= 0)) | (down & (way >= 0)))
        way = np.where(up, 1, np.where(down, -1, way))
        last = np.where(up | down, f, np.where(way > 0, np.maximum(last, f), np.where(way < 0, np.minimum(last, f), last)))
    total, worst, at = np.cumsum(np.concatenate([np.zeros((1, hh, W)), np.array(turns, float)]), 0), 0, 0
    for i in range(0, len(turns), max(1, n // 30)):
        over = (total[min(i + n, len(turns))] - total[i]) >= 7  # over three pairs
        if not over.any(): continue
        s = np.pad(over.cumsum(0).cumsum(1), ((1, 0), (1, 0))); share = (s[A:, B:] - s[:-A, B:] - s[A:, :-B] + s[:-A, :-B]).max() / (A * B)
        if share > worst: worst, at = share, i / fps
    print(f"{path.split('direction-2/')[-1]:34} {worst * 100:4.0f}% of a window flashes over 3 times a second{f' (second from {at:.2f} s)' if worst else ''}  {'RISK' if worst >= .25 else 'ok'}", flush=True)
