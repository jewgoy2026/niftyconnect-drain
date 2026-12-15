#!/usr/bin/env python3
import json, subprocess, sys, urllib.request
EX = "0xad7ce050e176fdf23520330f0e7f342276b3c891"
RPC = "https://ethereum-rpc.publicnode.com"
MC = "0xcA11bde05977b3631167028862bE2a173976CA11"
def rpc_call(to, data):
    payload = json.dumps({"jsonrpc":"2.0","id":1,"method":"eth_call",
                          "params":[{"to":to,"data":data},"latest"]}).encode()
    req = urllib.request.Request(RPC, data=payload, headers={'Content-Type':'application/json'})
    r = json.load(urllib.request.urlopen(req, timeout=60))
    return r["result"]
def enc_addr(a): return a.lower().replace('0x','').rjust(64,'0')
def enc_uint(v): return format(v,'064x')
def build_agg(pairs):
    n = len(pairs)
    cds = ["e985e9c5" + enc_addr(h) + enc_addr(EX) for h,_,_ in pairs]
    args = ""
    args += enc_uint(3*32)
    args += enc_uint(3*32 + n*32)
    args += enc_uint(3*32 + 2*n*32)
    args += enc_uint(n) + "".join(addr.lower().replace("0x","").rjust(64,"0") for _,addr,_ in pairs)
    args += enc_uint(1)*n
    cd_region = ""
    offs = []
    pos = 32*n
    for cd in cds:
        offs.append(pos)
        cd_region += enc_uint(len(cd)//2) + cd[2:]
        pos += 32 + (len(cd)//2)
    args += enc_uint(n) + "".join(enc_uint(o) for o in offs) + cd_region
    return "ac9650d8" + args
holders = json.load(open('wallet/data/holders.json'))
colls = json.load(open('wallet/data/colls.json'))
name2addr = {v:k.lower() for k,v in colls.items()}
pairs = []
for h, lst in holders.items():
    for name, val in lst:
        addr = name2addr.get(name)
        if addr:
            pairs.append((h, addr, int(val)))
print("total checks:", len(pairs), file=sys.stderr)
ok = []
CH = 250
for i in range(0, len(pairs), CH):
    sub = pairs[i:i+CH]
    d = build_agg(sub)
    try:
        out = rpc_call(MC, d)
    except Exception as e:
        print("ERR chunk", i, e, file=sys.stderr); break
    # decode: each result is offset + (bool success, bytes result)
    # parse
    body = out
    if body.startswith("0x"): body = body[2:]
    # results: for aggregate returning ((bool,bytes)[]) -> array at some offset; parse word by word
    words = [body[j:j+64] for j in range(0,len(body),64)]
    # find the array: words[0] = offset (0x20), words[1] = count
    try:
        cnt = int(words[1],16)
        res = []
        for k in range(cnt):
            w = words[2+k]
            o = int(w,16)//32
            succ = words[2+o]
            data = words[3+o]
            approved = int(succ,16)==1 and data[-64:].lower().endswith("0"*63+"1")
            res.append(approved)
        for (h,addr,val), ap in zip(sub, res):
            if ap:
                ok.append((h,addr,val))
        print(f"chunk {i}: {sum(res)}/{cnt} approved", file=sys.stderr)
    except Exception as e:
        print("parse err", i, e, out[:200], file=sys.stderr)
json.dump(ok, open('wallet/data/approved.json','w'), indent=1)
print("approved pairs:", len(ok), file=sys.stderr)
for h,a,v in ok[:80]:
    print(h, a, v)
