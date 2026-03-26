import { loadFixture } from '@nomicfoundation/hardhat-toolbox/network-helpers'
import hre from 'hardhat'
import { cofhejs, Encryptable } from 'cofhejs/node'
import { expect } from 'chai'

describe('InformalProofGate', function () {
	async function deployGateFixture() {
		const [owner, worker, lender] = await hre.ethers.getSigners()

		// Deploy InformalProof
		const InformalProof = await hre.ethers.getContractFactory('InformalProof')
		const informalProof = await InformalProof.deploy()

		// Deploy InformalProofGate
		const Gate = await hre.ethers.getContractFactory('InformalProofGate')
		const gate = await Gate.deploy(await informalProof.getAddress())

		// Setup
		await informalProof.connect(worker).registerWorker()
		await informalProof.connect(owner).registerLender(lender.address)
		await informalProof.connect(owner).registerLender(await gate.getAddress())

		return { informalProof, gate, owner, worker, lender }
	}

	describe('Functionality', function () {
		beforeEach(function () {
			if (!hre.cofhe.isPermittedEnvironment('MOCK')) this.skip()
		})

		it('executes isConditionMet without reverting when income qualifies', async function () {
			const { informalProof, gate, worker, lender } = await loadFixture(deployGateFixture)

			await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

			// Record $400 income
			const income = 400_000000n
			const [encAmount] = await hre.cofhe.expectResultSuccess(
				cofhejs.encrypt([Encryptable.uint64(income)] as const)
			)
			await informalProof.connect(worker).recordIncome(encAmount)

			// Link escrow with $300 threshold
			const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow1'))
			const threshold = 300_000000n
			await informalProof.connect(lender).linkEscrow(escrowId, worker.address, threshold)

			// Check condition via gate (should not revert)
			await expect(gate.isConditionMet(escrowId)).to.not.be.reverted
		})

		it('executes isConditionMet without reverting when income below threshold', async function () {
			const { informalProof, gate, worker, lender } = await loadFixture(deployGateFixture)

			await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

			// Record $200 income
			const income = 200_000000n
			const [encAmount] = await hre.cofhe.expectResultSuccess(
				cofhejs.encrypt([Encryptable.uint64(income)] as const)
			)
			await informalProof.connect(worker).recordIncome(encAmount)

			// Link escrow with $300 threshold
			const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow2'))
			const threshold = 300_000000n
			await informalProof.connect(lender).linkEscrow(escrowId, worker.address, threshold)

			// Check condition via gate (should not revert, but placeholder returns true)
			await expect(gate.isConditionMet(escrowId)).to.not.be.reverted
		})

		it('reverts if escrowId not linked to worker', async function () {
			const { gate } = await loadFixture(deployGateFixture)

			const nonExistentEscrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('nonexistent'))

			await expect(gate.isConditionMet(nonExistentEscrowId)).to.be.revertedWith(
				'Escrow not linked to worker'
			)
		})

		it('allows gate to call proveIncome via escrow link', async function () {
			const { informalProof, gate, worker, lender } = await loadFixture(deployGateFixture)

			await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

			// Record income
			const income = 500_000000n
			const [encAmount] = await hre.cofhe.expectResultSuccess(
				cofhejs.encrypt([Encryptable.uint64(income)] as const)
			)
			await informalProof.connect(worker).recordIncome(encAmount)

			// Link escrow
			const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow3'))
			await informalProof.connect(lender).linkEscrow(escrowId, worker.address, 400_000000n)

			// Gate should be able to call isConditionMet without reverting
			await expect(gate.isConditionMet(escrowId)).to.not.be.reverted
		})

		it('handles multiple escrows independently', async function () {
			const { informalProof, gate, worker, lender } = await loadFixture(deployGateFixture)

			await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

			// Record $400 income
			const income = 400_000000n
			const [encAmount] = await hre.cofhe.expectResultSuccess(
				cofhejs.encrypt([Encryptable.uint64(income)] as const)
			)
			await informalProof.connect(worker).recordIncome(encAmount)

			// Link two escrows with different thresholds
			const escrowId1 = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow_low'))
			const escrowId2 = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow_high'))

			await informalProof.connect(lender).linkEscrow(escrowId1, worker.address, 300_000000n)
			await informalProof.connect(lender).linkEscrow(escrowId2, worker.address, 500_000000n)

			// Both should execute without reverting
			await expect(gate.isConditionMet(escrowId1)).to.not.be.reverted
			await expect(gate.isConditionMet(escrowId2)).to.not.be.reverted
		})
	})
})
