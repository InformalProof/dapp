# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

InformalProof is a privacy-first income verification protocol for LATAM informal workers, built on Fhenix using Fully Homomorphic Encryption (FHE). Workers can prove their income meets thresholds without revealing exact amounts.

This repository extends the Fhenix CoFHE Hardhat Starter template with the InformalProof contracts and tests.

## Essential Commands

### Package Manager
**CRITICAL**: This project uses `pnpm`, not `npm`. Always use `pnpm` for all package management.

```bash
pnpm install          # Install dependencies
```

### Development Workflow
```bash
pnpm compile          # Compile Solidity contracts
pnpm test             # Run all tests with gas reporting
pnpm clean            # Clean artifacts and cache
```

### Solidity Compilation Requirements
- **Solidity version**: `0.8.25` (required for CoFHE)
- **EVM target**: `cancun` (MUST be set in hardhat.config.ts)
- These settings are non-negotiable for FHE contracts to work

### Testing
```bash
pnpm test                          # Run all tests on Hardhat network with mocks
pnpm test test/InformalProof.test.ts        # Run specific test file
pnpm localcofhe:test              # Run on local CoFHE network
```

### Network Deployment
```bash
# Arbitrum Sepolia (chainId: 421614)
pnpm arb-sepolia:deploy-counter
pnpm arb-sepolia:increment-counter

# Ethereum Sepolia (chainId: 11155111)
pnpm eth-sepolia:deploy-counter
```

## Architecture

### Core Contracts

**InformalProof.sol** - Main FHE contract
- Stores encrypted monthly income per worker (`euint64`)
- Provides boolean proofs to lenders without revealing amounts
- Implements 30-day reset period for monthly income cycles
- Key functions:
  - `registerWorker()` - Register and initialize reset timestamp
  - `recordIncome(InEuint64)` - Add encrypted income
  - `proveIncome(address, uint64)` - Return `ebool` comparison result
  - `resetMonthlyIncome()` - Zero income after 30 days
  - `linkEscrow(bytes32, address, uint64)` - Connect escrow to worker

**InformalProofGate.sol** - Escrow condition resolver
- Implements `IConditionResolver` for ReinieraOS integration
- Calls `proveIncome()` and handles FHE boolean results
- Wave 1: Simplified synchronous logic for testing
- Future: Async decryption callbacks

### FHE Data Flow

1. **Encryption**: Client uses `cofhejs.encrypt([Encryptable.uint64(amount)])`
2. **Storage**: Contract receives `InEuint64`, converts to `euint64` via `FHE.asEuint64()`
3. **Computation**: Homomorphic operations (`FHE.add()`, `FHE.gte()`) on encrypted data
4. **ACL**: `FHE.allowThis()` and `FHE.allow(ciphertext, address)` manage access
5. **Proof**: Return `ebool` result without decryption

### Test Architecture

Tests use CoFHE mock contracts for FHE simulation:
- `hre.cofhe.initializeWithHardhatSigner(signer)` - Initialize client
- `cofhejs.encrypt([Encryptable.uint64(value)])` - Encrypt inputs
- `hre.cofhe.expectResultSuccess()` - Assert successful operations
- Mock mode check: `hre.cofhe.isPermittedEnvironment('MOCK')`

All tests skip if not in MOCK environment via `beforeEach()` hook.

## Critical Implementation Details

### Reset Timestamp Bug Pattern
When adding time-based features, ALWAYS initialize timestamps on registration:
```solidity
function registerWorker() external {
    registeredWorkers[msg.sender] = true;
    lastResetTimestamp[msg.sender] = block.timestamp; // CRITICAL: Prevent immediate reset
    emit WorkerRegistered(msg.sender);
}
```

Without initialization, `lastResetTimestamp[address]` defaults to 0, allowing immediate resets.

### FHE Access Control Pattern (CRITICAL)

**Rule**: Every mutated encrypted value requires ACL updates IMMEDIATELY after assignment.

```solidity
// ✅ CORRECT Pattern
monthlyIncome[msg.sender] = FHE.add(monthlyIncome[msg.sender], amount);
FHE.allowThis(monthlyIncome[msg.sender]);  // MANDATORY: Contract can read in future txs
FHE.allow(monthlyIncome[msg.sender], msg.sender);  // User can decrypt their data

// ❌ WRONG - Missing FHE.allowThis()
monthlyIncome[msg.sender] = FHE.add(monthlyIncome[msg.sender], amount);
// Contract will lose access to this value!

// ✅ CORRECT - Return value pattern
function proveIncome(address worker, uint64 threshold) external returns (ebool) {
    ebool result = FHE.gte(monthlyIncome[worker], FHE.asEuint64(threshold));
    FHE.allow(result, msg.sender);  // Caller can decrypt
    FHE.allow(result, worker);      // Worker can decrypt
    return result;  // New encrypted value has permissions
}
```

**Common Mistakes:**
- ❌ Forgetting `FHE.allowThis()` on storage → Contract loses access
- ❌ Missing `FHE.allow()` on returns → Users cannot decrypt
- ❌ Not granting cross-contract access → Other contracts cannot process data

### Testing with CoFHE Mocks
```typescript
// Initialize before encryption
await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

// Encrypt values
const [encAmount] = await hre.cofhe.expectResultSuccess(
  cofhejs.encrypt([Encryptable.uint64(amount)] as const)
)

// Use encrypted values
await contract.recordIncome(encAmount)
```

## CoFHE Plugin Integration

The `cofhe-hardhat-plugin` automatically:
- Deploys mock contracts (MockTaskManager, MockACL, MockZkVerifier, MockQueryDecrypter)
- Provides `localcofhe` network configuration
- Injects test utilities into `hre.cofhe`

Import in hardhat.config.ts:
```typescript
import 'cofhe-hardhat-plugin'
```

## Environment Variables

Create `.env` file:
```bash
PRIVATE_KEY=<your-private-key>
ARBITRUM_SEPOLIA_RPC_URL=https://sepolia-rollup.arbitrum.io/rpc
ETHERSCAN_API_KEY=<optional>
ARBISCAN_API_KEY=<optional>
```

## Contract Deployment Pattern

See `scripts/deploy.ts` for deployment flow:
1. Deploy InformalProof
2. Deploy InformalProofGate with InformalProof address
3. Register deployer as lender
4. Register gate as lender (for proveIncome access)

## Key Dependencies

- `cofhejs` (0.3.1) - FHE client library
- `cofhe-hardhat-plugin` (0.3.1) - Hardhat FHE integration
- `@fhenixprotocol/cofhe-contracts` (0.0.13) - FHE.sol library
- `@fhenixprotocol/cofhe-mock-contracts` (0.3.1) - Testing mocks

## FHE AI Assistant Resources

For advanced FHE patterns and best practices, reference:
- **FHE AI Assistant**: https://github.com/marronjo/fhe-assistant
- **Core Patterns**: Load `core.md` from FHE AI Assistant for comprehensive FHE reference
- **Fhenix Docs**: https://cofhe-docs.fhenix.zone
- **Community**: Discord at https://discord.gg/FuVgxrvJMY

## FHE Security Checklist (Critical for All Changes)

**Mental Model**: *"Without FHE.allow() = passing a locked box without the key!"*

Before writing or modifying FHE code, verify:

1. ✅ **Appropriate bit-length selection** - Use `euint64` for USDC amounts, not `euint256`
2. ✅ **Every stored encrypted value → `FHE.allowThis()`** - Contract loses access otherwise
3. ✅ **Every returned new value → permission grant** - Use `FHE.allow()` or `FHE.allowSender()`
4. ✅ **Cross-contract sharing → explicit `FHE.allow()`** - Target contract needs explicit permission
5. ✅ **NO if-statements with `ebool`** - Use `FHE.select(condition, ifTrue, ifFalse)` instead
6. ✅ **All operations use FHE library functions** - No direct arithmetic (`+`, `-`, etc.) on encrypted types
7. ✅ **Events never expose encrypted data** - Only emit addresses and timestamps

### FHE.allow() Family Reference

```solidity
FHE.allow(value, address)           // Grant specific address decryption rights
FHE.allowSender(value)              // Grant caller access (gas-efficient for user returns)
FHE.allowThis(value)                // Enable contract self-access (MANDATORY for storage)
FHE.allowTransient(value, address)  // One-transaction temporary access
```

## Common Gotchas

1. **Always use pnpm** - npm will cause dependency issues
2. **Solidity 0.8.25 + Cancun EVM** - Required for FHE, non-negotiable
3. **Initialize timestamps** - Prevent 0-default vulnerabilities
4. **ACL after mutations** - Every encrypted value change needs `FHE.allowThis()`
5. **Test environment checks** - Use `beforeEach()` to skip non-MOCK tests
6. **Never use `ebool` in if-statements** - Compilation will fail; use `FHE.select()` instead
7. **Return permissions required** - New encrypted values need explicit allow before return
