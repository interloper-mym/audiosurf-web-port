"""Read float/double constants from a DLL. usage: peconst.py DLL ADDR..."""
import sys,struct
b=open(sys.argv[1],'rb').read();pe=struct.unpack_from('<I',b,60)[0];n=struct.unpack_from('<H',b,pe+6)[0];o=pe+24+struct.unpack_from('<H',b,pe+20)[0];base=struct.unpack_from('<I',b,pe+52)[0]
S=[struct.unpack_from('<IIII',b,o+40*i+8) for i in range(n)]
def off(a):
    r=a-base
    for vs,va,rs,rp in S:
        if va<=r<va+max(vs,rs): return r-va+rp
if __name__=='__main__':
    for a in sys.argv[2:]:
        p=off(int(a,16));print(a,'f32',struct.unpack_from('<f',b,p)[0],'f64',struct.unpack_from('<d',b,p)[0],b[p:p+8].hex())
