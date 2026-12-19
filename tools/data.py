"""Rebuild the small, offline light curves from MAST DR25 long-cadence FITS."""
from pathlib import Path
import os, hashlib, json, subprocess
import numpy as np
from scipy.ndimage import median_filter
from astropy.io import fits

out=Path('docs/data')
cache=Path(os.environ.get('FITS_DIR','build/fits'))
cache.mkdir(parents=True,exist_ok=True)
quarters='''2009131105131 2009166043257 2009259160929 2009350155506 2010078095331
2010174085026 2010265121752 2010355172524 2011073133259 2011177032512
2011271113734 2012004120508 2012088054726 2012179063303 2012277125453
2013011073258 2013098041711 2013131215648'''.split()

def verify(raw,hdu):
    # Some files have CHECKSUM but no DATASUM. Check the raw padded HDU.
    i=hdu.fileinfo()
    b=raw[i['hdrLoc']:i['datLoc']+i['datSpan']]
    value=int(np.frombuffer(b,'>u4').sum(dtype=np.uint64))
    while value>>32:
        value=(value & 0xffffffff)+(value>>32)
    if value!=0xffffffff: raise ValueError('HDU checksum mismatch')

log=[]
for star,kic,qs in [('k69','008692861',range(1,18)),('hat7','010666592',range(4))]:
    chunks=[]
    for q in qs:
        name=f'kplr{kic}-{quarters[q]}_llc.fits'
        url=f'https://archive.stsci.edu/missions/kepler/lightcurves/{kic[:4]}/{kic}/{name}'
        f=cache/name
        if not f.exists():
            subprocess.run(['curl','-fsSL','--retry','3',url,'-o',str(f)],check=True)
        raw=f.read_bytes()
        with fits.open(f) as h:
            for hdu in h: verify(raw,hdu)
            assert h[0].header['KEPLERID']==int(kic) and h[0].header['QUARTER']==q
            d=h[1].data
            t,y=d['TIME'].astype(float),d['PDCSAP_FLUX'].astype(float)
            good=(d['SAP_QUALITY']==0)&np.isfinite(t)&np.isfinite(y)&(y>0)
            t,y=t[good],y[good]
            residual=(y/median_filter(y,151,mode='reflect')-1)*1e6
            keep=np.abs(residual)<(2000 if star=='k69' else 12000)
            chunks.append(np.column_stack((t[keep],residual[keep])))
            log.append(dict(source=url,sha256=hashlib.sha256(raw).hexdigest(),rows=len(d),
                            good=len(y),used=int(keep.sum()),quarter=q))
    a=np.vstack(chunks)
    assert (np.diff(a[:,0])>0).all()
    np.savetxt(out/(star+'.csv'),a,fmt='%.7f,%.2f',header='time_bkjd,flux_ppm',comments='')
    print(star,len(a),a[0],a[-1],a[:,1].std())
Path('validation/sources.json').write_text(json.dumps(log,indent=2)+'\n')
