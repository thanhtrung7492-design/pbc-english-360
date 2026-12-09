"""Render one fresh en-GB lesson MP3 with the local Kokoro model and eSpeak dictionary."""
import argparse
import ctypes
import json
import os
import re
import subprocess
from pathlib import Path

import numpy as np
import onnxruntime as ort
from speech_en_gb import for_speech


def render(voice, text, destination, rate):
    root = Path(__file__).resolve().parents[1]
    weights = root / '_v61a-qa/phase-b/weights/kokoro'
    dictionary = root / '_v61a-qa/phase-b/venv/Lib/site-packages/espeakng_loader'
    destination = Path(destination).absolute()
    if destination.resolve() != destination or destination.exists() or destination.suffix.lower() != '.mp3':
        raise ValueError('Choose a new local .mp3 path.')
    words = for_speech(text)
    opt = ort.SessionOptions()
    opt.intra_op_num_threads = 3
    engine = ort.InferenceSession(str(weights/'kokoro-v1.0.onnx'), opt, providers=['CPUExecutionProvider'])
    vocab = json.loads((weights/'config.json').read_text())['vocab']
    lib = ctypes.CDLL(str(dictionary/'espeak-ng.dll'))
    lib.espeak_Initialize.argtypes = [ctypes.c_int,ctypes.c_int,ctypes.c_char_p,ctypes.c_int]
    if lib.espeak_Initialize(2,0,os.fsencode(dictionary),0) <= 0 or lib.espeak_SetVoiceByName(b'en-gb-x-rp') != 0:
        raise RuntimeError('Local British-English pronunciation dictionary unavailable')
    lib.espeak_TextToPhonemes.argtypes = [ctypes.POINTER(ctypes.c_void_p),ctypes.c_int,ctypes.c_int]
    lib.espeak_TextToPhonemes.restype = ctypes.c_char_p
    parts = []
    for phrase in re.findall(r'[^.!?,;:]+[.!?,;:]?',words):
        buffer = ctypes.create_string_buffer(phrase.strip().encode('utf-8'))
        pointer = ctypes.cast(buffer,ctypes.c_void_p)
        phones = []
        while pointer.value:
            result = lib.espeak_TextToPhonemes(ctypes.byref(pointer),1,2)
            if result:
                phones.append(result.decode())
        parts.append(' '.join(phones).strip() + (phrase[-1] if phrase[-1] in '.!?,;:' else ''))
    ipa = ' '.join(parts).replace('tʃ','ʧ').replace('dʒ','ʤ').replace('ɫ','l').replace('\u200d','').replace('\u0361','')
    ids = [vocab[c] for c in ipa if c in vocab]
    if not 2 < len(ids) < 509:
        raise ValueError('Render one complete short utterance at a time.')
    with np.load(weights/'voices-v1.0.bin') as profiles:
        style = profiles[voice][len(ids)]
    wave = engine.run(None,{'tokens':np.array([[0,*ids,0]],dtype='int64'),'style':style,'speed':np.array([1],dtype='float32')})[0].ravel()
    voiced = np.flatnonzero(np.abs(wave)>.003)
    if not len(voiced):
        raise ValueError('Synthesizer produced silence')
    wave = wave[max(0,voiced[0]-480):voiced[-1]+1800]
    wave = wave * min(.86/np.abs(wave).max(), .105/np.sqrt(np.mean(wave**2)))
    args = ['ffmpeg','-nostdin','-v','error','-f','f32le','-ar','24000','-ac','1','-i','-',
        '-af','atempo='+str(rate),'-c:a','libmp3lame','-b:a','96k','-metadata','artist=Kokoro '+voice,
        '-metadata','language=eng','-metadata','comment=en-GB; tempo='+str(rate),'-f','mp3','-']
    encoded = subprocess.run(args,input=wave.astype('<f4').tobytes(),stdout=subprocess.PIPE,check=True).stdout
    with destination.open('xb') as out:
        out.write(encoded)
    return words,ipa

if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('voice',choices=['bf_emma','bf_alice','bf_lily','bm_george','bm_daniel','bm_lewis'])
    p.add_argument('text')
    p.add_argument('destination')
    p.add_argument('--rate',type=float,choices=[.75,.85,1.0],default=1.0)
    args=p.parse_args()
    print(json.dumps(render(args.voice,args.text,args.destination,args.rate),ensure_ascii=True))
