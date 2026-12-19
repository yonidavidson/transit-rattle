"""Cut to the dialogue, build captions and mix an original stereo score."""
import json
import math
from pathlib import Path

import numpy as np
from scipy.io.wavfile import write
from scipy.signal import butter, resample_poly, sosfilt

RATE, FPS = 48000, 24
SPF = RATE // FPS
SCENES = json.loads(Path("film/script.json").read_text())
BUILD = Path("build")
ROOT = Path("docs")


def stamp(seconds):
    ms = round(1000 * seconds)
    return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02}.{ms%1000:03}"


def speech():
    timeline, clips, captions = [], [], ["WEBVTT", ""]
    pos = 0
    for scene in SCENES:
        with np.load(BUILD / "voice" / (scene["id"] + ".npz")) as source:
            samples = resample_poly(source["audio"], 2, 1)
            starts = source["starts"]
        assert len(starts) == len(scene["cues"])
        # Gently reduce rumble and level each take with a voiced-frame RMS meter.
        samples = sosfilt(butter(2, 70, "highpass", fs=RATE, output="sos"), samples)
        level = np.mean(samples[:len(samples)//960*960].reshape(-1, 960)**2, axis=1)
        samples *= .15 / np.sqrt(level[level > level.max()*.008].mean())
        samples *= np.minimum(1, np.minimum(np.arange(len(samples)), np.arange(len(samples))[::-1])/240)
        lead = 18 if scene["id"] == "open" else 7
        tail = 54 if scene["id"] == "try" else 12
        n = lead + math.ceil(len(samples)/SPF) + tail
        cut = np.zeros(n*SPF, dtype=np.float32)
        cut[lead*SPF:lead*SPF+len(samples)] = .86*np.tanh(samples/.86)
        clips.append(cut)
        starts = starts + lead/FPS
        for j, line in enumerate(scene["cues"]):
            a = max(0, starts[j]-.09)
            z = starts[j+1]-.15 if j+1<len(starts) else (n-tail)/FPS+.19
            captions.extend([f"{stamp(pos/FPS+a)} --> {stamp(pos/FPS+z)}", line, ""])
        timeline.append(dict(id=scene["id"], frame=pos, frames=n, cues=np.round(starts, 3).tolist()))
        print(stamp(pos/FPS), scene["id"], n)
        pos += n
    print("Duration", stamp(pos/FPS), pos, "frames")
    (ROOT/"captions.vtt").write_text("\n".join(captions)+"\n")
    (BUILD/"timing.json").write_text(json.dumps(timeline, indent=2)+"\n")
    return np.concatenate(clips), timeline


def music(length, timeline):
    # Slow sustained chords, two high answering notes and their echoes.
    bed = np.zeros((length, 2), dtype=np.float32)
    def play(start, duration, key, amp, pan, bell=False):
        l = round(start*RATE)
        end = min(length, l+round(duration*RATE))
        if end <= l:
            return
        t = np.arange(end-l)/RATE
        freq = 2*np.pi*440*2**((key-69)/12)
        if bell:
            env = (1-np.exp(-t*100))*np.exp(-t*1.26)
            wave = np.sin(freq*t) + .28*np.sin(freq*2.002*t)*np.exp(-2*t) + .1*np.sin(freq*3.007*t)*np.exp(-4*t)
        else:
            env = np.sin(np.pi*t/duration)**1.45
            wave = np.sin(freq*t)+.32*np.sin(freq*t*2.001+.4)+.23*np.sin(freq*t*1.003)
        note = (amp*wave*env).astype(np.float32)
        bed[l:end, 0] += note*np.sqrt(1-pan)
        bed[l:end, 1] += note*np.sqrt(pan)
    # Keep a musical pulse independent of scene cuts.
    chords = [(38,45,52,53,60),(34,41,50,53,57),(41,48,52,57,60),(36,43,50,52,55),
              (38,45,53,57,64),(31,43,50,53,58),(34,41,48,53,57),(36,43,50,55,60)]
    beat = 60/72
    for i, start in enumerate(np.arange(0,length/RATE,beat*8)):
        chord = chords[i%len(chords)]
        for j, note in enumerate(chord):
            play(start+j*.08, 9.9, note, [.012,.009,.006,.005,.004][j], [.5,.37,.71,.16,.79][j])
        if i%4 != 2:
            for j in (0, 2, 3):
                play(start+(2.5+j)*beat, 4.9, chord[(j+i)%3+2]+12, .010 if j==0 else .006, .24+j*.17, True)
    for scene in timeline:
        pos = scene["frame"]/FPS
        if scene["id"] in ["open", "seam", "search", "second", "try"]:
            for j,note in enumerate([69,76,81]):
                play(pos+.12+j*.43, 4.8, note, [.025,.015,.009][j], [.32,.68,.45][j], True)
    for seconds,gain in [(.34,.16),(.61,.08)]:
        delay = round(seconds*RATE)
        bed[delay:] += bed[:-delay,::-1]*gain
    fade = RATE*2
    bed[-fade:] *= np.linspace(1,0,fade)[:,None]**1.5
    return bed


if __name__ == "__main__":
    voice, timeline = speech()
    backing = music(len(voice), timeline)
    # Lower the score under speech, using 100 ms lookahead and a slow release.
    power = np.sqrt((voice.reshape(-1, SPF)**2).mean(axis=1))
    env = np.minimum(1,power/.038)
    for i in reversed(range(len(env)-1)):
        env[i] = max(env[i], env[i+1]-.15)
    for i in range(1,len(env)):
        env[i] = max(env[i], env[i-1]-.046)
    backing *= (1.12-.45*np.repeat(env, SPF))[:,None]
    mix = backing+voice[:, None]
    print("Voice and score RMS (dBFS)", *[round(10*np.log10((a**2).mean()), 2) for a in [voice, backing]])
    assert np.abs(mix).max() < 1
    write(BUILD/"score.wav", RATE, np.round(mix*32767).astype("<i2"))
