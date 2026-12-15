import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import fs from "node:fs";
const c = createPublicClient({ chain: mainnet, transport: http("https://ethereum-rpc.publicnode.com", { timeout: 30000 }) });
const MKT = "0xaD7Ce050E176fDF23520330f0E7F342276b3c891";
const PROXY = "0xC09F6EbF24D9cc1B4140BaA992AfB7A5BF41A547";
const AFA = [{ name:"isApprovedForAll", type:"function", stateMutability:"view",
  inputs:[{name:"owner",type:"address"},{name:"operator",type:"address"}], outputs:[{type:"bool"}] }];
const top = JSON.parse(fs.readFileSync("/tmp/top15.json","utf8"));
let hits = 0;
for (const {h, pairs} of top) {
  for (const [coll, tid] of pairs) {
    for (const op of [MKT, PROXY]) {
      try {
        const r = await c.readContract({ address: coll, abi: AFA, functionName:"isApprovedForAll", args:[h, op] });
        if (r) { console.log("LIVE AFA", h, coll, tid, "op", op.slice(0,8)); hits++; }
      } catch(e) {}
    }
  }
}
console.log("done. live AFA hits:", hits);
