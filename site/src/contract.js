import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { ExecutionResult } from "genlayer-js/types";
import { CONTRACT_ADDRESS, CHAIN_NAME } from "./config.js";

const readClient = createClient({ chain: studionet });

const parse = (out) => {
  if (typeof out !== "string") return out;
  return out ? JSON.parse(out) : "";
};

export async function read(fn, args = []) {
  const out = await readClient.readContract({
    address: CONTRACT_ADDRESS,
    functionName: fn,
    args,
  });
  return parse(out);
}

let writeClient = null;

export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("No browser wallet found. Install MetaMask or another EVM wallet.");
  }
  const [account] = await window.ethereum.request({ method: "eth_requestAccounts" });
  writeClient = createClient({
    chain: studionet,
    account,
    provider: window.ethereum,
  });
  // Switch the wallet to the right GenLayer network before writing.
  await writeClient.connect(CHAIN_NAME);
  return account;
}

export async function write(fn, args = [], onHash) {
  if (!writeClient) throw new Error("Connect your wallet first.");
  const hash = await writeClient.writeContract({
    address: CONTRACT_ADDRESS,
    functionName: fn,
    args,
  });
  if (onHash) onHash(hash);
  const receipt = await readClient.waitForFinalization({ hash });
  if (receipt.txExecutionResultName !== ExecutionResult.FINISHED_WITH_RETURN) {
    throw new Error(
      "Transaction did not succeed: " + (receipt.txExecutionResultName || "unknown"),
    );
  }
  return receipt;
}
