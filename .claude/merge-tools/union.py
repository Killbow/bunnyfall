import sys
for p in sys.argv[1:]:
    s=open(p,encoding='utf8',newline='').read()
    out=[];mode=None;ours=[];theirs=[]
    for ln in s.split('\n'):
        if ln.startswith('<<<<<<< '): mode='o';ours=[];theirs=[];continue
        if mode=='o' and ln.startswith('|||||||'): mode='b';continue
        if mode in('o','b') and ln.startswith('======='): mode='t';continue
        if mode=='t' and ln.startswith('>>>>>>> '):
            merged=list(ours)
            for t in theirs:
                if t.strip()=='' or t not in merged: merged.append(t)
            out+=merged;mode=None;continue
        if mode=='o': ours.append(ln)
        elif mode=='t': theirs.append(ln)
        elif mode=='b': pass
        else: out.append(ln)
    open(p,'w',encoding='utf8',newline='').write('\n'.join(out))
    print('resolved',p)
