"""Build synthetic narration, captions and a quiet original score. Run at repo root."""
import wave, sys, json, math, hashlib
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly
import onnxruntime as ort
ort.disable_telemetry_events()
from piper_tts import PiperVoice, SynthesisConfig
root=Path('build')
root.mkdir(exist_ok=True)
voice=PiperVoice.load(sys.argv[1])
sr=48000
text=json.loads(Path('film/script.json').read_text())
fps=24
stamp=lambda s:f'{int(s//3600):02d}:{int(s//60)%60:02d}:{s%60:06.3f}'
start=0
segments=[]
track=[]
vtt=['WEBVTT','']
for i,(title,words) in enumerate(text):
    f=root/f'voice{i}.wav'
    with wave.open(str(f),'wb') as out:
        voice.synthesize_wav(words,out,syn_config=SynthesisConfig(length_scale=1.01,noise_scale=.34,noise_w_scale=.36))
    with wave.open(str(f),'rb') as w:
        a=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32768
        a=resample_poly(a,sr,w.getframerate())
    # Light soft-knee compression keeps speech clear on phone speakers.
    a=.79*np.tanh(a*2.15)
    frames=math.ceil((len(a)/sr+1.55+(1.5 if i==len(text)-1 else 0))*fps)
    segments.append(frames)
    clip=np.zeros(frames*sr//fps)
    clip[int(sr*.55):int(sr*.55)+len(a)]=a
    clean=words.replace('Astro Pie','Astropy').replace('Kepler sixty nine','Kepler-69')
    import re
    sentences=re.split(r'(?<=[.?!]) ',clean)
    count=0
    for sentence in sentences:
        left=start+.45+count/len(clean)*len(a)/sr
        count+=len(sentence)+1
        right=start+.45+count/len(clean)*len(a)/sr
        vtt.extend([f'{stamp(left)} --> {stamp(right)}',sentence,''])
    track.append(clip); start+=frames/fps
Path('docs/captions.vtt').write_text('\n'.join(vtt)+'\n')
Path('build/timing.json').write_text(json.dumps(segments))
audio=np.concatenate(track)
bed=np.zeros_like(audio)
pos=0
for i,frames in enumerate(segments):
    dur=frames/fps
    for k,note in enumerate([[38,45,52,57],[34,41,48,53],[41,48,55,60],[36,43,50,55]][i%4]):
        begin=int((pos+k*.26)*sr)
        end=min(len(audio),begin+int((dur+2.0)*sr))
        t=np.arange(end-begin)/sr
        env=np.minimum(1,t/1.8)*np.minimum(1,(len(t)/sr-t)/3.0)
        freq=440*2**((note-69)/12)
        bed[begin:end]+=env*.013*(np.sin(2*np.pi*freq*t)+.38*np.sin(2*np.pi*(freq*2+.13)*t))
    for k,note in enumerate([69,76,81,83]):
        begin=int((pos+k*.92)*sr)
        end=min(len(audio),begin+sr*4)
        t=np.arange(end-begin)/sr
        bed[begin:end]+=.018*np.sin(2*np.pi*440*2**((note-69)/12)*t)*np.exp(-1.55*t)*np.minimum(t*40,1)
    pos+=dur
with wave.open('build/score.wav','wb') as w:
    w.setparams((1,2,sr,0,'NONE','NONE'))
    w.writeframes((np.clip(audio+bed,-.99,.99)*32767).astype('<i2').tobytes())
print(start,segments,flush=True)
