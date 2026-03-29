# Deployment & Verification Update - March 29, 2026

## Current Deployment Status

### Successfully Deployed Contracts on Arbitrum Sepolia

All contracts have been deployed and **verified** on Arbitrum Sepolia testnet:

#### InformalProof (Main FHE Contract)
- **Address:** `0x2b87fC209861595342d36E71daB22839534d4aC7`
- **Constructor Args:** `0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d` (Official USDC Testnet)
- **Status:** ✅ VERIFIED
- **Explorer:** https://sepolia.arbiscan.io/address/0x2b87fC209861595342d36E71daB22839534d4aC7#code

#### InformalProofGate (Escrow Condition Resolver)
- **Address:** `0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b`
- **Constructor Args:** `0x2b87fC209861595342d36E71daB22839534d4aC7` (InformalProof)
- **Status:** ✅ VERIFIED
- **Explorer:** https://sepolia.arbiscan.io/address/0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b#code

#### USDC Token (Official Testnet)
- **Address:** `0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d`
- **Source:** [Circle Official USDC Contract Addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
- Used for lender registration fees (1 USDC)
- This is the official Circle USDC testnet token for Arbitrum Sepolia

---

## Hardhat Configuration Update

The `hardhat.config.ts` has been updated to use the proper **Etherscan API V2** format for contract verification.

### Key Changes

1. **Single API Key Configuration**
   - Changed from network-specific API keys to single unified key
   - One Etherscan API key works across all chains (Ethereum, Arbitrum, etc.)

2. **API V2 URL Format**
   - Updated to `https://api.etherscan.io/v2/api`
   - Removed `?chainid=` query parameter (handled automatically by plugin)

3. **Import Path Updates**
   - Changed from `cofhe-hardhat-plugin` to `@cofhe/hardhat-plugin`
   - Applied to hardhat.config.ts and task files

### Current Configuration

```typescript
// hardhat.config.ts
import { HardhatUserConfig } from 'hardhat/config'
import '@nomicfoundation/hardhat-toolbox'
import '@nomicfoundation/hardhat-ethers'
import '@cofhe/hardhat-plugin'  // ✅ Updated import
import * as dotenv from 'dotenv'
import './tasks'

dotenv.config()

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.25',
    settings: {
      evmVersion: 'cancun',
      optimizer: { enabled: true, runs: 200 }
    },
  },
  defaultNetwork: 'hardhat',
  networks: {
    'eth-sepolia': {
      url: process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia.publicnode.com',
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
      chainId: 11155111,
      gasMultiplier: 1.2,
      timeout: 60000,
      httpHeaders: {},
    },
    'arb-sepolia': {
      url: process.env.ARBITRUM_SEPOLIA_RPC_URL || 'https://sepolia-rollup.arbitrum.io/rpc',
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
      chainId: 421614,
      gasMultiplier: 1.2,
      timeout: 60000,
      httpHeaders: {},
    },
  },
  // ✅ Updated to Etherscan API V2 format
  etherscan: {
    apiKey: process.env.ARBISCAN_API_KEY || '',  // Single API key string
    customChains: [
      {
        network: 'arb-sepolia',
        chainId: 421614,
        urls: {
          apiURL: 'https://api.etherscan.io/v2/api',  // V2 URL without chainid param
          browserURL: 'https://sepolia.arbiscan.io',
        },
      },
    ],
  },
  sourcify: {
    enabled: false,
  },
}

export default config
```

### What Changed

| Before (V1 - Deprecated) | After (V2 - Current) |
|--------------------------|----------------------|
| `apiKey: { 'arb-sepolia': '...', arbitrumSepolia: '...' }` | `apiKey: process.env.ARBISCAN_API_KEY` |
| `apiURL: 'https://api.etherscan.io/v2/api?chainid=421614'` | `apiURL: 'https://api.etherscan.io/v2/api'` |
| `import 'cofhe-hardhat-plugin'` | `import '@cofhe/hardhat-plugin'` |

---

## Verification Process

### Commands Used

```bash
# Verify InformalProof
pnpm hardhat verify --network arb-sepolia \
  0x2b87fC209861595342d36E71daB22839534d4aC7 \
  0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d

# Verify InformalProofGate
pnpm hardhat verify --network arb-sepolia \
  0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b \
  0x2b87fC209861595342d36E71daB22839534d4aC7
```

### Expected Output

```
Successfully submitted source code for contract
contracts/InformalProofGate.sol:InformalProofGate at 0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b
for verification on the block explorer. Waiting for verification result...

The contract 0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b has already been verified on the block explorer.
https://sepolia.arbiscan.io/address/0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b#code
```

### Verification Troubleshooting Notes

During the verification process, we encountered some warnings but verification still succeeded:

1. **Warning:** `"You are using a deprecated V1 endpoint"`
   - **Status:** Fixed by updating config to V2 format
   - **Action:** Use single API key instead of network-specific keys

2. **Warning:** `"Missing chainid parameter (required for v2 api)"`
   - **Status:** Warning only - source code still submitted successfully
   - **Note:** Check Arbiscan directly to confirm verification
   - **Outcome:** Both contracts verified successfully despite warning

3. **Info:** `"Contract is already verified"`
   - **Status:** Success! This message confirms verification worked
   - **Action:** No further action needed

---

## Environment Variables Required

Ensure your `.env` file contains:

```bash
PRIVATE_KEY=0xyour_private_key_here
ARBITRUM_SEPOLIA_RPC_URL=https://sepolia-rollup.arbitrum.io/rpc
SEPOLIA_RPC_URL=https://ethereum-sepolia.publicnode.com
ARBISCAN_API_KEY=your_etherscan_api_key_here
```

**Note:** The same Etherscan API key works for:
- Ethereum Sepolia
- Arbitrum Sepolia
- Other Etherscan-supported chains

---

## Compiler Settings

Critical settings for FHE contract compilation:

```typescript
solidity: {
  version: '0.8.25',           // Required for CoFHE
  settings: {
    evmVersion: 'cancun',      // MUST be set for FHE
    optimizer: {
      enabled: true,
      runs: 200
    }
  },
}
```

---

## Frontend Integration

Use these addresses in your frontend configuration:

```typescript
// config/contracts.ts
export const CONTRACTS = {
  arbitrumSepolia: {
    informalProof: '0x2b87fC209861595342d36E71daB22839534d4aC7',
    informalProofGate: '0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b',
    mockUSDC: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d',
  },
};

export const EXPLORER_URLS = {
  arbitrumSepolia: 'https://sepolia.arbiscan.io',
};

export const NETWORK_INFO = {
  arbitrumSepolia: {
    chainId: 421614,
    name: 'Arbitrum Sepolia',
    rpcUrl: 'https://sepolia-rollup.arbitrum.io/rpc',
    currency: 'ETH',
  },
};
```

---

## Quick Reference

### Deployment Commands

```bash
# Compile
pnpm compile

# Test
pnpm test

# Deploy
pnpm hardhat run scripts/deploy.ts --network arb-sepolia

# Verify
pnpm hardhat verify --network arb-sepolia <ADDRESS> [CONSTRUCTOR_ARGS...]
```

### Network Details

- **Chain ID:** 421614
- **RPC:** https://sepolia-rollup.arbitrum.io/rpc
- **Explorer:** https://sepolia.arbiscan.io
- **Faucet:** https://faucet.quicknode.com/arbitrum/sepolia

---

## Testing the Deployment

### 1. Check Contract on Arbiscan

Visit the verified contract URLs:
- InformalProof: https://sepolia.arbiscan.io/address/0x2b87fC209861595342d36E71daB22839534d4aC7#code
- InformalProofGate: https://sepolia.arbiscan.io/address/0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b#code

You should see:
- ✅ Green checkmark indicating verification
- Source code tab with full Solidity code
- Read/Write contract interfaces

### 2. Test Worker Registration

```bash
# Use Hardhat console
pnpm hardhat console --network arb-sepolia

# In console:
const InformalProof = await ethers.getContractFactory('InformalProof')
const contract = InformalProof.attach('0x2b87fC209861595342d36E71daB22839534d4aC7')

await contract.registerWorker()
console.log('Worker registered!')
```

### 3. Test Income Recording (FHE)

```typescript
import { cofhejs, Encryptable } from 'cofhejs/node';
import { cofhejs_initializeWithHardhatSigner } from '@cofhe/hardhat-plugin';

// Initialize CoFHE client
const [signer] = await ethers.getSigners();
await cofhejs_initializeWithHardhatSigner(signer);

// Encrypt income amount ($500 in USDC units)
const income = 500_000000n;
const [encAmount] = await cofhejs.encrypt([Encryptable.uint64(income)]);

// Record encrypted income
await contract.recordIncome(encAmount.data[0]);
console.log('Income recorded (encrypted)');
```

---

## Migration from Old Config

If you have an older hardhat.config.ts, here's what to update:

### 1. Update Imports

```typescript
// OLD
import 'cofhe-hardhat-plugin'

// NEW
import '@cofhe/hardhat-plugin'
```

### 2. Update Etherscan Config

```typescript
// OLD (Deprecated V1)
etherscan: {
  apiKey: {
    'arb-sepolia': process.env.ARBISCAN_API_KEY || '',
    'eth-sepolia': process.env.ARBISCAN_API_KEY || '',
    arbitrumSepolia: process.env.ARBISCAN_API_KEY || '',
  },
  customChains: [{
    network: 'arb-sepolia',
    chainId: 421614,
    urls: {
      apiURL: 'https://api.etherscan.io/v2/api?chainid=421614',  // With chainid param
      browserURL: 'https://sepolia.arbiscan.io',
    },
  }],
}

// NEW (V2)
etherscan: {
  apiKey: process.env.ARBISCAN_API_KEY || '',  // Single string
  customChains: [{
    network: 'arb-sepolia',
    chainId: 421614,
    urls: {
      apiURL: 'https://api.etherscan.io/v2/api',  // Without chainid param
      browserURL: 'https://sepolia.arbiscan.io',
    },
  }],
}
```

### 3. Update Task Files

Update all files in `tasks/` directory:

```typescript
// OLD
import { cofhejs_initializeWithHardhatSigner } from 'cofhe-hardhat-plugin'

// NEW
import { cofhejs_initializeWithHardhatSigner } from '@cofhe/hardhat-plugin'
```

---

## Resources

- **CoFHE Docs:** https://cofhe-docs.fhenix.zone
- **Etherscan API V2 Migration:** https://docs.etherscan.io/v2-migration
- **Hardhat Verification:** https://hardhat.org/hardhat-runner/plugins/nomicfoundation-hardhat-verify
- **Arbitrum Sepolia Explorer:** https://sepolia.arbiscan.io
- **Fhenix Discord:** https://discord.gg/FuVgxrvJMY

---

## Summary

### What Was Done

1. ✅ Deployed InformalProof contract to Arbitrum Sepolia
2. ✅ Deployed InformalProofGate contract to Arbitrum Sepolia
3. ✅ Verified both contracts on Arbiscan
4. ✅ Updated hardhat.config.ts to use Etherscan API V2 format
5. ✅ Fixed import paths from `cofhe-hardhat-plugin` to `@cofhe/hardhat-plugin`
6. ✅ Documented configuration changes and verification process

### Next Steps

1. Test contracts using Hardhat console or frontend
2. Register additional lenders if needed
3. Integrate with ReinieraOS escrow system
4. Build frontend UI for worker income recording
5. Consider mainnet deployment when ready

---

**Last Updated:** March 29, 2026
**Network:** Arbitrum Sepolia (Testnet)
**Status:** Fully Deployed & Verified
