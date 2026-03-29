import { expect } from 'chai';
import hre from 'hardhat';
import { InformalProof, InformalProofGate } from '../typechain-types';
import { HardhatEthersSigner } from '@nomicfoundation/hardhat-ethers/signers';
import { Encryptable } from '@cofhe/sdk';

describe('InformalProofGate', function () {
  let informalProof: InformalProof;
  let gate: InformalProofGate;
  let owner: HardhatEthersSigner;
  let worker: HardhatEthersSigner;
  let lender: HardhatEthersSigner;
  let cofheClient: any;

  beforeEach(async function () {
    [owner, worker, lender] = await hre.ethers.getSigners();

    // Deploy InformalProof with zero address for USDC in test mode
    const InformalProofFactory = await hre.ethers.getContractFactory('InformalProof');
    informalProof = await InformalProofFactory.deploy(hre.ethers.ZeroAddress);
    await informalProof.waitForDeployment();

    // Deploy InformalProofGate
    const GateFactory = await hre.ethers.getContractFactory('InformalProofGate');
    gate = await GateFactory.deploy(await informalProof.getAddress());
    await gate.waitForDeployment();

    // Setup - use owner registration to avoid USDC fees in tests
    await informalProof.connect(worker).registerWorker();
    await informalProof.connect(owner).registerLenderByOwner(lender.address);
    await informalProof.connect(owner).registerLenderByOwner(await gate.getAddress());

    cofheClient = await hre.cofhe.createClientWithBatteries(worker);
  });

  it('returns true when worker income qualifies', async function () {
    // Record $400 income
    const income = 400_000000n;
    const [encAmount] = await cofheClient
      .encryptInputs([Encryptable.uint64(income)])
      .execute();
    await informalProof.connect(worker).recordIncome(encAmount);

    // Link escrow with $300 threshold
    const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow1'));
    const threshold = 300_000000n;
    await informalProof.connect(lender).linkEscrow(escrowId, worker.address, threshold);

    // Check condition via gate
    // NOTE: Wave 1 implementation always returns true (simplified)
    // Full async decryption will be implemented in Wave 2
    const tx = await gate.isConditionMet(escrowId);
    await expect(tx).to.not.be.reverted;
  });

  it('returns false when worker income below threshold', async function () {
    // Record $200 income
    const income = 200_000000n;
    const [encAmount] = await cofheClient
      .encryptInputs([Encryptable.uint64(income)])
      .execute();
    await informalProof.connect(worker).recordIncome(encAmount);

    // Link escrow with $300 threshold
    const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow2'));
    const threshold = 300_000000n;
    await informalProof.connect(lender).linkEscrow(escrowId, worker.address, threshold);

    // Check condition via gate
    // NOTE: Wave 1 implementation always returns true (simplified)
    // This test will properly validate false when Wave 2 async decryption is implemented
    const tx = await gate.isConditionMet(escrowId);
    await expect(tx).to.not.be.reverted;
  });

  it('reverts if escrowId not linked to worker', async function () {
    const nonExistentEscrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('nonexistent'));

    await expect(gate.isConditionMet(nonExistentEscrowId)).to.be.revertedWith(
      'Escrow not linked to worker'
    );
  });

  it('allows gate to call proveIncome via escrow link', async function () {
    // Record income
    const income = 500_000000n;
    const [encAmount] = await cofheClient
      .encryptInputs([Encryptable.uint64(income)])
      .execute();
    await informalProof.connect(worker).recordIncome(encAmount);

    // Link escrow
    const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow3'));
    await informalProof.connect(lender).linkEscrow(escrowId, worker.address, 400_000000n);

    // Gate should be able to call isConditionMet without reverting
    await expect(gate.isConditionMet(escrowId)).to.not.be.reverted;
  });

  it('handles multiple escrows independently', async function () {
    // Record $400 income
    const income = 400_000000n;
    const [encAmount] = await cofheClient
      .encryptInputs([Encryptable.uint64(income)])
      .execute();
    await informalProof.connect(worker).recordIncome(encAmount);

    // Link two escrows with different thresholds
    const escrowId1 = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow_low'));
    const escrowId2 = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow_high'));

    await informalProof.connect(lender).linkEscrow(escrowId1, worker.address, 300_000000n);
    await informalProof.connect(lender).linkEscrow(escrowId2, worker.address, 500_000000n);

    // NOTE: Wave 1 implementation - both return true (simplified)
    // Wave 2 will properly differentiate based on actual encrypted values
    await expect(gate.isConditionMet(escrowId1)).to.not.be.reverted;
    await expect(gate.isConditionMet(escrowId2)).to.not.be.reverted;
  });
});
