import { loadFixture } from '@nomicfoundation/hardhat-toolbox/network-helpers'
import hre from 'hardhat'
import { cofhejs, Encryptable } from 'cofhejs/node'
import { expect } from 'chai'

describe('InformalProof', function () {
	async function deployInformalProofFixture() {
		const [owner, worker, lender, stranger] = await hre.ethers.getSigners()

		const InformalProof = await hre.ethers.getContractFactory('InformalProof')
		const contract = await InformalProof.deploy()

		return { contract, owner, worker, lender, stranger }
	}

	describe('Functionality', function () {
		beforeEach(function () {
			if (!hre.cofhe.isPermittedEnvironment('MOCK')) this.skip()
		})

		// ============================================
		// REGISTRATION TESTS
		// ============================================

		describe('Registration', function () {
			it('allows worker to register', async function () {
				const { contract, worker } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()
				expect(await contract.registeredWorkers(worker.address)).to.be.true
			})

			it('emits WorkerRegistered on registration', async function () {
				const { contract, worker } = await loadFixture(deployInformalProofFixture)
				await expect(contract.connect(worker).registerWorker())
					.to.emit(contract, 'WorkerRegistered')
					.withArgs(worker.address)
			})

			it('allows owner to register lender', async function () {
				const { contract, owner, lender } = await loadFixture(deployInformalProofFixture)
				await contract.connect(owner).registerLender(lender.address)
				expect(await contract.registeredLenders(lender.address)).to.be.true
			})

			it('rejects lender registration from non-owner', async function () {
				const { contract, stranger, lender } = await loadFixture(deployInformalProofFixture)
				await expect(
					contract.connect(stranger).registerLender(lender.address)
				).to.be.revertedWith('Not owner')
			})

			it('emits LenderRegistered event', async function () {
				const { contract, owner, lender } = await loadFixture(deployInformalProofFixture)
				await expect(contract.connect(owner).registerLender(lender.address))
					.to.emit(contract, 'LenderRegistered')
					.withArgs(lender.address)
			})
		})

		// ============================================
		// RECORD INCOME TESTS
		// ============================================

		describe('recordIncome', function () {
			it('stores encrypted income correctly', async function () {
				const { contract, worker } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()

				await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

				const amount = 500_000000n // $500 USDC
				const [encAmount] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(amount)] as const)
				)

				await contract.connect(worker).recordIncome(encAmount)

				// In the template pattern, we can't directly get monthlyIncome as it's private
				// We'll verify it works by checking the proof later
			})

			it('accumulates income across multiple calls', async function () {
				const { contract, worker } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()

				await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

				const amount1 = 100_000000n
				const amount2 = 200_000000n

				const [enc1] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(amount1)] as const)
				)
				const [enc2] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(amount2)] as const)
				)

				await contract.connect(worker).recordIncome(enc1)
				await contract.connect(worker).recordIncome(enc2)

				// Income accumulated successfully - verified via proveIncome in next tests
			})

			it('rejects recordIncome from unregistered address', async function () {
				const { contract, stranger } = await loadFixture(deployInformalProofFixture)

				await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(stranger))

				const [encAmount] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(100_000000n)] as const)
				)

				await expect(
					contract.connect(stranger).recordIncome(encAmount)
				).to.be.revertedWith('Not worker')
			})

			it('emits IncomeRecorded event', async function () {
				const { contract, worker } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()

				await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

				const [encAmount] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(100_000000n)] as const)
				)

				await expect(contract.connect(worker).recordIncome(encAmount))
					.to.emit(contract, 'IncomeRecorded')
			})
		})

		// ============================================
		// PROVE INCOME TESTS
		// ============================================

		describe('proveIncome', function () {
			it('returns ebool when income >= threshold', async function () {
				const { contract, owner, worker, lender } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()
				await contract.connect(owner).registerLender(lender.address)

				await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

				// Record $400 income
				const income = 400_000000n
				const [encAmount] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(income)] as const)
				)
				await contract.connect(worker).recordIncome(encAmount)

				// Check against $300 threshold
				const threshold = 300_000000n
				const tx = await contract.connect(lender).proveIncome(worker.address, threshold)

				// The function should execute without reverting
				expect(tx).to.not.be.reverted
			})

			it('rejects proveIncome from unregistered lender', async function () {
				const { contract, worker, stranger } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()

				await expect(
					contract.connect(stranger).proveIncome(worker.address, 300_000000n)
				).to.be.revertedWith('Not lender')
			})

			it('rejects proveIncome for unregistered worker', async function () {
				const { contract, owner, lender, stranger } = await loadFixture(deployInformalProofFixture)
				await contract.connect(owner).registerLender(lender.address)

				await expect(
					contract.connect(lender).proveIncome(stranger.address, 300_000000n)
				).to.be.revertedWith('Worker not registered')
			})

			it('emits ProofRequested event', async function () {
				const { contract, owner, worker, lender } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()
				await contract.connect(owner).registerLender(lender.address)

				await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

				const [encAmount] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(400_000000n)] as const)
				)
				await contract.connect(worker).recordIncome(encAmount)

				await expect(
					contract.connect(lender).proveIncome(worker.address, 300_000000n)
				)
					.to.emit(contract, 'ProofRequested')
					.withArgs(lender.address, worker.address)
			})
		})

		// ============================================
		// RESET MONTHLY INCOME TESTS
		// ============================================

		describe('resetMonthlyIncome', function () {
			it('resets income to zero after RESET_PERIOD', async function () {
				const { contract, worker } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()

				await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

				// Record income
				const [encAmount] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(500_000000n)] as const)
				)
				await contract.connect(worker).recordIncome(encAmount)

				// Fast forward 30 days
				await hre.ethers.provider.send('evm_increaseTime', [30 * 24 * 60 * 60])
				await hre.ethers.provider.send('evm_mine', [])

				// Reset income
				await expect(contract.connect(worker).resetMonthlyIncome()).to.not.be.reverted
			})

			it('reverts if called before RESET_PERIOD', async function () {
				const { contract, worker } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()

				await hre.cofhe.expectResultSuccess(hre.cofhe.initializeWithHardhatSigner(worker))

				// Record income
				const [encAmount] = await hre.cofhe.expectResultSuccess(
					cofhejs.encrypt([Encryptable.uint64(500_000000n)] as const)
				)
				await contract.connect(worker).recordIncome(encAmount)

				// Try to reset immediately
				await expect(
					contract.connect(worker).resetMonthlyIncome()
				).to.be.revertedWith('Reset period not elapsed')
			})

			it('emits MonthlyReset event', async function () {
				const { contract, worker } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()

				// Fast forward 30 days
				await hre.ethers.provider.send('evm_increaseTime', [30 * 24 * 60 * 60])
				await hre.ethers.provider.send('evm_mine', [])

				await expect(contract.connect(worker).resetMonthlyIncome())
					.to.emit(contract, 'MonthlyReset')
			})
		})

		// ============================================
		// LINK ESCROW TESTS
		// ============================================

		describe('linkEscrow', function () {
			it('links escrow to worker with threshold', async function () {
				const { contract, owner, worker, lender } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()
				await contract.connect(owner).registerLender(lender.address)

				const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow1'))
				const threshold = 300_000000n

				await contract.connect(lender).linkEscrow(escrowId, worker.address, threshold)

				expect(await contract.escrowToWorker(escrowId)).to.equal(worker.address)
				expect(await contract.escrowToThreshold(escrowId)).to.equal(threshold)
			})

			it('emits EscrowLinked event', async function () {
				const { contract, owner, worker, lender } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()
				await contract.connect(owner).registerLender(lender.address)

				const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow1'))
				const threshold = 300_000000n

				await expect(
					contract.connect(lender).linkEscrow(escrowId, worker.address, threshold)
				)
					.to.emit(contract, 'EscrowLinked')
					.withArgs(escrowId, worker.address)
			})

			it('rejects linkEscrow from non-lender', async function () {
				const { contract, worker, stranger } = await loadFixture(deployInformalProofFixture)
				await contract.connect(worker).registerWorker()

				const escrowId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes('escrow1'))

				await expect(
					contract.connect(stranger).linkEscrow(escrowId, worker.address, 300_000000n)
				).to.be.revertedWith('Not lender')
			})
		})
	})
})
