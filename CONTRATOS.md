# CONTRACTS - InformalProof

Complete guide to deployed contracts and how to integrate them in the frontend.

## Deployed Contract Addresses

### Arbitrum Sepolia (Testnet) ✅

All contracts are **verified** on Arbiscan:

#### InformalProof (Main FHE Contract)
- **Address:** `0x2b87fC209861595342d36E71daB22839534d4aC7`
- **Explorer:** https://sepolia.arbiscan.io/address/0x2b87fC209861595342d36E71daB22839534d4aC7#code
- **Purpose:** Stores encrypted monthly income and provides boolean proofs

#### InformalProofGate (Condition Resolver)
- **Address:** `0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b`
- **Explorer:** https://sepolia.arbiscan.io/address/0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b#code
- **Purpose:** ReinieraOS integration for escrow

#### USDC (Official Testnet Token)
- **Address:** `0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d`
- **Source:** [Circle Official USDC](https://developers.circle.com/stablecoins/usdc-contract-addresses)
- **Purpose:** Official USDC testnet token for Arbitrum Sepolia (used for lender registration fees)

### Network Information

```javascript
const NETWORK_CONFIG = {
  chainId: 421614,
  name: 'Arbitrum Sepolia',
  rpcUrl: 'https://sepolia-rollup.arbitrum.io/rpc',
  explorerUrl: 'https://sepolia.arbiscan.io'
}
```

---

## Frontend Setup

### 1. Install Dependencies

```bash
# ethers.js v6
npm install ethers

# CoFHE for encryption
npm install cofhejs

# Optional: wagmi + viem for React
npm install wagmi viem @tanstack/react-query
```

### 2. Configuration File

```typescript
// src/config/contracts.ts
export const CONTRACTS = {
  arbitrumSepolia: {
    informalProof: '0x2b87fC209861595342d36E71daB22839534d4aC7',
    informalProofGate: '0x7cb8c6eDc4a135112fD0fB98ecDC4667E168e38b',
    usdc: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d', // Official Circle USDC testnet
  },
} as const;

export const NETWORK = {
  chainId: 421614,
  name: 'Arbitrum Sepolia',
  rpcUrl: 'https://sepolia-rollup.arbitrum.io/rpc',
  explorerUrl: 'https://sepolia.arbiscan.io',
} as const;
```

---

## Main Functions

### For Workers

#### 1. Register as Worker

```typescript
import { ethers } from 'ethers';

async function registerWorker() {
  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();

  const contract = new ethers.Contract(
    CONTRACTS.arbitrumSepolia.informalProof,
    ['function registerWorker()'],
    signer
  );

  const tx = await contract.registerWorker();
  await tx.wait();
  console.log('✅ Registered as worker');
}
```

#### 2. Record Encrypted Income

```typescript
import { cofhejs, Encryptable } from 'cofhejs';

async function recordIncome(amountUSD: number) {
  // 1. Initialize CoFHE
  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  await cofhejs.initialize(signer);

  // 2. Convert USD to USDC units (6 decimals)
  const usdcUnits = BigInt(Math.floor(amountUSD * 1_000000));

  // 3. Encrypt the amount
  const encrypted = await cofhejs.encrypt([
    Encryptable.uint64(usdcUnits)
  ]);

  // 4. Send transaction
  const contract = new ethers.Contract(
    CONTRACTS.arbitrumSepolia.informalProof,
    ['function recordIncome(bytes calldata encAmount)'],
    signer
  );

  const tx = await contract.recordIncome(encrypted.data[0]);
  await tx.wait();

  console.log(`✅ Income of $${amountUSD} recorded (encrypted)`);
}

// Usage
await recordIncome(500); // Record $500
```

### For Lenders

#### 3. Verify Worker Income

```typescript
import { cofhejs, FheTypes } from 'cofhejs';

async function verifyIncome(workerAddress: string, thresholdUSD: number) {
  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  await cofhejs.initialize(signer);

  // Convert threshold to USDC units
  const thresholdUnits = BigInt(Math.floor(thresholdUSD * 1_000000));

  const contract = new ethers.Contract(
    CONTRACTS.arbitrumSepolia.informalProof,
    ['function proveIncome(address worker, uint64 threshold) returns (bytes)'],
    signer
  );

  // Get encrypted result
  const encryptedResult = await contract.proveIncome(
    workerAddress,
    thresholdUnits
  );

  // Decrypt result (ebool -> boolean)
  const qualifies = await cofhejs.unseal(encryptedResult, FheTypes.Bool);

  console.log(`Worker meets threshold of $${thresholdUSD}:`, qualifies);
  return qualifies;
}
```

---

## Complete Example: React Component

```typescript
// WorkerDashboard.tsx
import { useState } from 'react';
import { useAccount, useSigner } from 'wagmi';
import { ethers } from 'ethers';
import { cofhejs, Encryptable } from 'cofhejs';

export function WorkerDashboard() {
  const { address } = useAccount();
  const { data: signer } = useSigner();
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRecordIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signer) return;

    try {
      setLoading(true);
      const amountUSD = parseFloat(amount);

      // Initialize CoFHE
      await cofhejs.initialize(signer);

      // Encrypt amount
      const usdcUnits = BigInt(Math.floor(amountUSD * 1_000000));
      const encrypted = await cofhejs.encrypt([
        Encryptable.uint64(usdcUnits)
      ]);

      // Call contract
      const contract = new ethers.Contract(
        '0x2b87fC209861595342d36E71daB22839534d4aC7',
        ['function recordIncome(bytes calldata encAmount)'],
        signer
      );

      const tx = await contract.recordIncome(encrypted.data[0]);
      await tx.wait();

      alert(`Income of $${amountUSD} recorded!`);
      setAmount('');
    } catch (error) {
      console.error(error);
      alert('Error recording income');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleRecordIncome}>
      <h2>Record Income</h2>
      <input
        type="number"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Amount in USD"
        step="0.01"
        min="0"
        required
      />
      <button type="submit" disabled={loading || !address}>
        {loading ? 'Processing...' : 'Record'}
      </button>
    </form>
  );
}
```

---

## Contract ABIs

Complete ABIs are in `artifacts/contracts/`:

```typescript
// InformalProof ABI (main functions)
const InformalProofABI = [
  "function registerWorker()",
  "function recordIncome(bytes calldata encAmount)",
  "function proveIncome(address worker, uint64 threshold) returns (bytes)",
  "function registerLender()",
  "function linkEscrow(bytes32 escrowId, address worker, uint64 threshold)",
  "function resetMonthlyIncome()",
  "function registeredWorkers(address) view returns (bool)",
  "function registeredLenders(address) view returns (bool)"
];
```

---

## Utility Helpers

```typescript
// utils/contracts.ts

// Convert USD to USDC units (6 decimals)
export function toUSDCUnits(usdAmount: number): bigint {
  return BigInt(Math.floor(usdAmount * 1_000000));
}

// Convert USDC units to USD
export function fromUSDCUnits(usdcUnits: bigint): number {
  return Number(usdcUnits) / 1_000000;
}

// Get explorer URL for an address
export function getExplorerUrl(address: string): string {
  return `https://sepolia.arbiscan.io/address/${address}`;
}

// Get explorer URL for a transaction
export function getTxExplorerUrl(txHash: string): string {
  return `https://sepolia.arbiscan.io/tx/${txHash}`;
}
```

---

## Additional Resources

- **Verified Contracts:** https://sepolia.arbiscan.io/address/0x2b87fC209861595342d36E71daB22839534d4aC7#code
- **CoFHE Docs:** https://cofhe-docs.fhenix.zone
- **Arbitrum Docs:** https://docs.arbitrum.io
- **ethers.js Docs:** https://docs.ethers.org/v6

---

**Last Updated:** March 29, 2026
**Network:** Arbitrum Sepolia (Testnet)
**Status:** ✅ Deployed and Verified
