"""Turn FFmpeg's WMA number tables (wmadata.h) into web/src/wmadata.js. usage: python tools/make_wma_tables.py FFMPEG_FOLDER"""
import json,os,re,sys
src=re.sub(r'/\*.*?\*/','',open(os.path.join(sys.argv[1],'wmadata.h'),encoding='utf8').read(),flags=re.S)
def table(name):
    body=re.search(re.escape(name)+r'(?:\[\w*\])+\s*=\s*\{(.*?)\};',src,re.S).group(1)
    num=lambda s:[float(x) if '.' in x else int(x,0) for x in re.findall(r'-?(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)',s)]
    rows=re.findall(r'\{([^{}]*)\}',body);return [num(r) for r in rows] if rows else num(body)
out={'bands':{r:table('exponent_band_%d'%r) for r in(22050,32000,44100)},'gain':table('ff_wma_hgain_hufftab'),'lsp':table('ff_wma_lsp_codebook'),
     'coefs':[{'codes':table(f'coef{i}_huffcodes'),'bits':table(f'coef{i}_huffbits'),'levels':table(f'levels{i}')} for i in range(6)]}
for c in out['coefs']:assert len(c['codes'])==len(c['bits']) and sum(c['levels'])+2==len(c['bits']),(len(c['codes']),len(c['bits']),sum(c['levels']))
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web','src','wmadata.js'),'w',encoding='utf8',newline='\n') as f:
    f.write('// Number tables of the Windows Media Audio decoder, made by tools/make_wma_tables.py from FFmpeg 7.1, libavcodec/wmadata.h.\n// Copyright (c) 2002 The FFmpeg Project. Licence: GNU LGPL 2.1 or later, see LICENSE-wma.txt.\nexport const WMA_TABLES='+json.dumps(out,separators=(',',':'))+';\n')
print('ok')
