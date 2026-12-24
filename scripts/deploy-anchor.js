// Usage: set CHAIN_RPC_URL and CHAIN_PRIVATE_KEY in .env (testnet key only), then `npm run deploy:anchor`.
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import solc from 'solc';
import { JsonRpcProvider, Wallet, ContractFactory } from 'ethers';

const { CHAIN_RPC_URL, CHAIN_PRIVATE_KEY } = process.env;
if (!CHAIN_RPC_URL || !CHAIN_PRIVATE_KEY) throw new Error('Set CHAIN_RPC_URL and CHAIN_PRIVATE_KEY in .env');

const source = readFileSync(new URL('../contracts/ReliefAnchor.sol', import.meta.url), 'utf8');
const output = JSON.parse(solc.compile(JSON.stringify({
  language: 'Solidity',
  sources: { 'ReliefAnchor.sol': { content: source } },
  settings: { evmVersion: 'paris', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
})));
const errors = output.errors?.filter((e) => e.severity === 'error');
if (errors?.length) throw new Error(errors.map((e) => e.formattedMessage).join('\n'));

const { abi, evm } = output.contracts['ReliefAnchor.sol'].ReliefAnchor;
const wallet = new Wallet(CHAIN_PRIVATE_KEY, new JsonRpcProvider(CHAIN_RPC_URL));
const contract = await new ContractFactory(abi, evm.bytecode.object, wallet).deploy();
await contract.waitForDeployment();
console.log(`Deployed. Add to .env:\nANCHOR_ADDRESS=${await contract.getAddress()}`);
