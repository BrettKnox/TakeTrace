"""Optional research check. Supply verified PGSCOM MuQ-MuLan ONNX files locally."""
import sys, subprocess
from pathlib import Path
import numpy as np
import onnxruntime as ort

def load(file):
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    return ort.InferenceSession(str(Path(sys.argv[1])/file), opts, providers=['CPUExecutionProvider'])

mel, audio = load('mel.onnx'), load('audio_q4.onnx')
def embed(x):
    m = mel.run(None, {'wav': x.reshape(1,-1)})[0]
    return audio.run(None, {'mel': m})[0].flatten()

js = """
const {fixture,rate}=require('./match.js');
const {query,recording,target,decoy}=fixture(Number(process.argv[1]));
for(const a of [query,recording.slice(target*rate,(target+10)*rate),recording.slice(decoy*rate,(decoy+10)*rate)])
  process.stdout.write(Buffer.from(a.buffer));
"""
ordered = 0
wins = 0
for seed in range(1,13):
    raw = subprocess.check_output(['node','-e',js,str(seed)],cwd=Path(__file__).parent)
    a,b,c = np.frombuffer(raw,dtype='<f4').reshape(3,-1)
    q,t,d = map(embed,[a,b,c])
    def halves(x):
        return [embed(np.tile(part,2)) for part in np.split(x,2)]
    l,r = halves(a)
    u,v = halves(b)
    aligned = (l@u + r@v)/2
    swapped = l@r  # clean decoy = query with its halves exchanged
    ordered += int(aligned > swapped)
    wins += int(q@t > q@d)
    print(seed, round(float(aligned),5), round(float(swapped),5), round(float(q@t),5), round(float(q@d),5), flush=True)
print('MuQ strict wins against swapped halves',wins,'/ 12')


print('MuQ ordered half wins',ordered,'/ 12')
