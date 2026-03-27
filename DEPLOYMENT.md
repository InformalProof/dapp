# InformalProof Deployment Guide

Complete guide for deploying InformalProof contracts on Arbitrum Sepolia testnet.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Deployment Steps](#deployment-steps)
- [Contract Verification](#contract-verification)
- [Post-Deployment](#post-deployment)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Tools

- **Node.js**: v18 or higher
- **pnpm**: v8 or higher (NOT npm!)
- **Git**: For cloning the repository

### Required Accounts

1. **Wallet with Testnet ETH**
   - Get Arbitrum Sepolia ETH from [Arbitrum Faucet](https://faucet.quicknode.com/arbitrum/sepolia)
   - Minimum: ~0.01 ETH for deployment

2. **Etherscan API Key**
   - Sign up at [Etherscan](https://etherscan.io/register)
   - Create API key at [API Dashboard](https://etherscan.io/apidashboard)
   - Works for all chains (Arbitrum, Ethereum, etc.) with API V2

---

## Environment Setup

### 1. Install Dependencies

```bash
pnpm install
```

**CRITICAL**: Always use `pnpm`, not `npm`. This project uses pnpm workspaces.

### 2. Configure Environment Variables

Create a `.env` file in the project root:

```bash
# .env
PRIVATE_KEY=0xyour_private_key_here
ARBITRUM_SEPOLIA_RPC_URL=https://sepolia-rollup.arbitrum.io/rpc
ETHERSCAN_API_KEY=your_etherscan_api_key_here
ARBISCAN_API_KEY=your_etherscan_api_key_here
```

**Security Notes:**
- Never commit `.env` to git (already in `.gitignore`)
- Use testnet keys only
- For production, use hardware wallets or key management services

### 3. Verify Configuration

Check your Hardhat configuration supports Arbitrum Sepolia:

```bash
pnpm hardhat --version
```

Expected networks:
- `hardhat` (local)
- `localcofhe` (local FHE network)
- `arb-sepolia` (Arbitrum Sepolia testnet)
- `eth-sepolia` (Ethereum Sepolia testnet)

---

## Deployment Steps

### Step 1: Compile Contracts

```bash
pnpm compile
```

**Expected output:**
```
Compiled 6 Solidity files successfully (evm target: cancun).
```

**Requirements:**
- Solidity version: `0.8.25`
- EVM target: `cancun`

### Step 2: Run Tests (Optional but Recommended)

```bash
pnpm test
```

**Expected:** All 24 tests should pass:
- Registration tests (workers + lenders)
- Income recording with FHE encryption
- Income proof verification
- Monthly reset functionality
- Escrow linking

### Step 3: Deploy to Arbitrum Sepolia

```bash
pnpm hardhat run scripts/deploy.ts --network arb-sepolia
```

**Expected output:**
```
Deploying contracts with account: 0x...
Account balance: 100000000000000000 (0.1 ETH)

Deploying InformalProof...
InformalProof deployed to: 0x...

Deploying InformalProofGate...
InformalProofGate deployed to: 0x...

Registering test lender...
Test lender registered: 0x...

Registering gate as lender...
Gate registered as lender: 0x...

=== Deployment Summary ===
InformalProof: 0x...
InformalProofGate: 0x...
Deployer (registered as lender): 0x...
```

**What gets deployed:**

1. **InformalProof** - Main FHE contract
   - Stores encrypted monthly income per worker
   - Provides boolean proofs to lenders
   - Implements 30-day reset cycles

2. **InformalProofGate** - Escrow condition resolver
   - Integrates with ReinieraOS
   - Calls `proveIncome()` for escrow conditions
   - Returns boolean without revealing amounts

**Automatic Setup:**
- Deployer registered as lender
- Gate contract registered as lender (required for `proveIncome` access)

---

## Contract Verification

### Automatic Verification (Recommended)

The project is configured to use Etherscan API V2 for verification:

```bash
# Verify InformalProof
pnpm hardhat verify --network arb-sepolia 0xYOUR_INFORMALPROOF_ADDRESS

# Verify InformalProofGate (with constructor args)
pnpm hardhat verify --network arb-sepolia 0xYOUR_GATE_ADDRESS "0xYOUR_INFORMALPROOF_ADDRESS"
```

**Expected output:**
```
Successfully submitted source code for contract...
```

**Note:** Verification can take 1-2 minutes. Check status at:
- InformalProof: `https://sepolia.arbiscan.io/address/0xYOUR_ADDRESS#code`

### Manual Verification (If Automatic Fails)

1. **Flatten the contract:**
   ```bash
   pnpm hardhat flatten contracts/InformalProof.sol > InformalProof_flat.sol
   ```

2. **Go to Arbiscan:**
   - Navigate to your contract address
   - Click "Verify and Publish"

3. **Enter details:**
   - **Compiler Type:** Solidity (Single file)
   - **Compiler Version:** v0.8.25+commit.b61c2a91
   - **Open Source License:** MIT
   - **Optimization:** No
   - **EVM Version:** cancun

4. **Paste flattened code** and submit

### Verification Troubleshooting

If you see: `"You are using a deprecated V1 endpoint"`

**Solution:** Update `hardhat.config.ts`:

```typescript
etherscan: {
  apiKey: {
    'arb-sepolia': process.env.ARBISCAN_API_KEY || '',
  },
  customChains: [
    {
      network: 'arb-sepolia',
      chainId: 421614,
      urls: {
        apiURL: 'https://api.etherscan.io/v2/api?chainid=421614',
        browserURL: 'https://sepolia.arbiscan.io',
      },
    },
  ],
}
```

---

## Post-Deployment

### 1. Save Contract Addresses

Create a `deployments.json` file:

```json
{
  "arbitrum-sepolia": {
    "chainId": 421614,
    "contracts": {
      "InformalProof": "0x...",
      "InformalProofGate": "0x..."
    },
    "deployer": "0x...",
    "timestamp": "2026-03-26T00:00:00.000Z"
  }
}
```

### 2. Test Deployment

```typescript
// Test script example
import { ethers } from 'hardhat';

async function main() {
  const informalProof = await ethers.getContractAt(
    'InformalProof',
    '0xYOUR_ADDRESS'
  );

  // Test registration
  const [worker] = await ethers.getSigners();
  await informalProof.registerWorker();
  console.log('Worker registered successfully');
}
```

### 3. Register Additional Lenders

```typescript
const tx = await informalProof.registerLender('0xLENDER_ADDRESS');
await tx.wait();
console.log('Lender registered');
```

### 4. Frontend Integration

Update your frontend configuration:

```typescript
// config.ts
export const contracts = {
  arbitrumSepolia: {
    informalProof: '0xYOUR_INFORMALPROOF_ADDRESS',
    informalProofGate: '0xYOUR_GATE_ADDRESS',
  },
};
```

---

## Troubleshooting

### Issue: "Insufficient funds"

**Solution:**
- Get more testnet ETH from faucet
- Check balance: `await ethers.provider.getBalance(address)`

### Issue: "Nonce too high"

**Solution:**
```bash
# Reset your account nonce in MetaMask
# Settings > Advanced > Clear activity tab data
```

### Issue: Contract deployment fails silently

**Solution:**
```bash
# Check gas estimation
pnpm hardhat run scripts/deploy.ts --network arb-sepolia --verbose

# Increase gas limit in hardhat.config.ts
networks: {
  'arb-sepolia': {
    gas: 10000000,
    gasPrice: 1000000000, // 1 gwei
  }
}
```

### Issue: "Transaction underpriced"

**Solution:**
```typescript
// In hardhat.config.ts
'arb-sepolia': {
  gasMultiplier: 1.5, // Increase from 1.2
}
```

### Issue: Verification fails with "Already verified"

**Solution:**
Contract is already verified! Check on Arbiscan.

---

## Network Information

### Arbitrum Sepolia

- **Chain ID:** 421614
- **RPC URL:** https://sepolia-rollup.arbitrum.io/rpc
- **Explorer:** https://sepolia.arbiscan.io
- **Faucet:** https://faucet.quicknode.com/arbitrum/sepolia

### Ethereum Sepolia

- **Chain ID:** 11155111
- **RPC URL:** https://ethereum-sepolia.publicnode.com
- **Explorer:** https://sepolia.etherscan.io
- **Faucet:** https://sepoliafaucet.com

---

## Deployment Costs

Approximate gas costs on Arbitrum Sepolia:

| Contract | Gas Used | Cost (~$0.01/tx) |
|----------|----------|------------------|
| InformalProof | ~2.5M gas | ~$0.025 |
| InformalProofGate | ~1.8M gas | ~$0.018 |
| registerLender | ~50k gas | ~$0.0005 |
| **Total** | ~4.4M gas | ~$0.044 |

**Note:** Testnet costs are negligible. Mainnet will be higher.

---

## Contract Architecture

### InformalProof.sol

**Key Functions:**
- `registerWorker()` - Worker self-registration
- `recordIncome(InEuint64)` - Add encrypted monthly income
- `proveIncome(address, uint64)` - Return ebool comparison
- `resetMonthlyIncome()` - Zero income after 30 days
- `linkEscrow(bytes32, address, uint64)` - Connect escrow to worker

**FHE Operations:**
- Uses `euint64` for USDC amounts
- Homomorphic addition for income accumulation
- Comparison operations return `ebool`

### InformalProofGate.sol

**Key Functions:**
- `isConditionMet(bytes32)` - Check escrow condition
- Implements `IConditionResolver` interface

**Integration:**
- Used by ReinieraOS escrow system
- Calls `proveIncome()` on linked workers

---

## Security Considerations

### FHE Access Control

Every encrypted operation MUST include proper ACL:

```solidity
// ✅ CORRECT
monthlyIncome[msg.sender] = FHE.add(monthlyIncome[msg.sender], amount);
FHE.allowThis(monthlyIncome[msg.sender]);  // Contract can read
FHE.allow(monthlyIncome[msg.sender], msg.sender);  // User can decrypt
```

### Common Mistakes

1. ❌ Missing `FHE.allowThis()` on storage
2. ❌ Missing `FHE.allow()` on return values
3. ❌ Using `if(ebool)` instead of `FHE.select()`
4. ❌ Forgetting to initialize timestamps

---

## Additional Resources

- [Fhenix CoFHE Docs](https://cofhe-docs.fhenix.zone)
- [Hardhat Documentation](https://hardhat.org/docs)
- [Etherscan API V2 Migration](https://docs.etherscan.io/v2-migration)
- [FHE AI Assistant](https://github.com/marronjo/fhe-assistant)

---

## Support

For issues or questions:
- GitHub: [InformalProof Issues](https://github.com/your-repo/issues)
- Discord: [Fhenix Community](https://discord.gg/FuVgxrvJMY)
- Docs: [Project README](./README.md)

---

## Changelog

### 2026-03-26
- Initial deployment to Arbitrum Sepolia
- InformalProof: `0x60f8D0A79b440A29eB392372D7604c953D8b7F60`
- InformalProofGate: `0x276241396092F742502F137588e1F4901c30E869`
- Verified contracts on Arbiscan
- Updated to Etherscan API V2
