import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import fs from "node:fs";
const c = createPublicClient({ chain: mainnet, transport: http("https://ethereum-rpc.publicnode.com", { timeout: 30000 }) });
const MKT = "0xaD7Ce050E176fDF23520330f0E7F342276b3c891";
const PROXY = "0xC09F6EbF24D9cc1B4140BaA992AfB7A5BF41A547";
const AFA = [{ name:"isApprovedForAll", type:"function", stateMutability:"view",
  inputs:[{name:"owner",type:"address"},{name:"operator",type:"address"}], outputs:[{type:"bool"}] }];
const pairs = JSON.parse(fs.readFileSync("/tmp/pairs.json","utf8"));
// unique (holder,coll) pairs, exclude dead
const seen = new Set();
const uniq = [];
for (const p of pairs) {
  if (p.holder === "0x000000000000000000000000000000000000dead") continue;
  const k = p.holder + ":" + p.coll;
  if (seen.has(k)) continue;
  seen.add(k); uniq.push(p);
}
console.log("unique (holder,coll) pairs:", uniq.length);
let hits = 0, checked = 0;
for (const p of uniq) {
  for (const op of [MKT, PROXY]) {
    try {
      const r = await c.readContract({ address: p.coll, abi: AFA, functionName:"isApprovedForAll", args:[p.holder, op] });
      checked++;
      if (r) { console.log("LIVE AFA", p.holder, p.name, p.tid, "op", op.slice(0,8)); hits++; }
    } catch(e) {}
  }
}
console.log("done. checked:", checked, "live AFA hits:", hits);
