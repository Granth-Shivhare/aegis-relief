// Optional: publish the ledger's latest hash to an EVM test network (for example Sepolia or Polygon Amoy).
const ABI = ['function anchor(bytes32 head, uint256 entries)', 'function anchoredAt(bytes32) view returns (uint256)'];

export const anchorEnabled = (env) => Boolean(env.CHAIN_RPC_URL && env.CHAIN_PRIVATE_KEY && env.ANCHOR_ADDRESS);

export async function anchorHead(env, head, entries) {
  const { JsonRpcProvider, Wallet, Contract } = await import('ethers');
  const wallet = new Wallet(env.CHAIN_PRIVATE_KEY, new JsonRpcProvider(env.CHAIN_RPC_URL));
  const tx = await new Contract(env.ANCHOR_ADDRESS, ABI, wallet).anchor('0x' + head, entries);
  await tx.wait();
  return tx;
}
