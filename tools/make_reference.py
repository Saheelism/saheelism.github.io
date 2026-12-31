"""Travel times of the Python model for 40 random starts and 4 departure times. Run inside munich-transit-scenarios: python make_reference.py reference.json"""
import json,sys,numpy as np,pandas as pd
from pathlib import Path
from mts import access; from mts.network import load,to_xy
net=load(Path('data')); z=access.zones(pd.read_csv('data/population.csv.gz')); O=to_xy([48.14],[11.56])[0]; xy=to_xy(z.lat,z.lon)
o=np.random.default_rng(3).choice(len(z),40,replace=False); access.LONGEST=45.
res=[]
for s in (450.,467.,480.,494.):
    t=access.travel_times(net,z,o,access.Window(s,s+1,5)); res.append(np.round(t,3).tolist())
json.dump(dict(o=[[float(v) for v in xy[i]-O] for i in o],starts=[450,467,480,494],t=res),open(sys.argv[1],'w'))
