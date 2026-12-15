import { createPublicClient, http, encodeFunctionData, decodeFunctionResult } from "viem";
import { mainnet } from "viem/chains";
import fs from "node:fs";
const c = createPublicClient({ chain: mainnet, transport: http("https://ethereum-rpc.publicnode.com", { timeout: 60000 }) });
const MKT = "0xaD7Ce050E176fDF23520330f0E7F342276b3c891";
const PROXY = "0xC09F6EbF24D9cc1B4140BaA992AfB7A5BF41A547";
const AFA_ABI = [{ name:"isApprovedForAll", type:"function", stateMutability:"view",
  inputs:[{name:"owner",type:"address"},{name:"operator",type:"address"}], outputs:[{type:"bool"}] }];
const pairs = JSON.parse(fs.readFileSync("/tmp/pairs.json","utf8"));
const seen = new Set(); const uniq = [];
for (const p of pairs) {
  if (p.holder === "0x000000000000000000000000000000000000dead") continue;
  const k = p.holder + ":" + p.coll;
  if (seen.has(k)) continue; seen.add(k); uniq.push(p);
}
console.log("unique pairs:", uniq.length);
// build multicall: each call = {address: coll, abi, functionName, args}
const calls = [];
for (const p of uniq) {
  calls.push({ address: p.coll, abi: AFA_ABI, functionName: "isApprovedForAll", args: [p.holder, MKT] });
  calls.push({ address: p.coll, abi: AFA_ABI, functionName: "isApprovedForAll", args: [p.holder, PROXY] });
}
let hits = 0;
const CHUNK = 400;
for (let i = 0; i < calls.length; i += CHUNK) {
  const chunk = calls.slice(i, i + CHUNK);
  try {
    const res = await c.multicall({ contracts: chunk, allowFailure: true });
    for (let j = 0; j < res.length; j++) {
      const r = res[j];
      if (r.status === "success" && r.result === true) {
        const p = uniq[Math.floor((i + j) / 2)];
        const op = (i + j) % 2 === 0 ? "MKT" : "PROXY";
        console.log("LIVE AFA", p.holder, p.name, p.tid, op);
        hits++;
      }
    }
  } catch(e) { console.log("chunk err", i, String(e).slice(0,80)); }
  process.stdout.write(`\rprogress ${Math.min(i+CHUNK, calls.length)}/${calls.length} hits=${hits}   `);
}
console.log("\ndone. hits:", hits);
