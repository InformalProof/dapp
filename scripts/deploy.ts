import hre from 'hardhat';

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log('Deploying contracts with account:', deployer.address);
  console.log('Account balance:', (await hre.ethers.provider.getBalance(deployer.address)).toString());

  // Deploy InformalProof
  console.log('\nDeploying InformalProof...');
  const InformalProof = await hre.ethers.getContractFactory('InformalProof');
  const informalProof = await InformalProof.deploy();
  await informalProof.waitForDeployment();
  const ipAddress = await informalProof.getAddress();
  console.log('InformalProof deployed to:', ipAddress);

  // Deploy InformalProofGate
  console.log('\nDeploying InformalProofGate...');
  const Gate = await hre.ethers.getContractFactory('InformalProofGate');
  const gate = await Gate.deploy(ipAddress);
  await gate.waitForDeployment();
  const gateAddress = await gate.getAddress();
  console.log('InformalProofGate deployed to:', gateAddress);

  // Register deployer as test lender
  console.log('\nRegistering test lender...');
  const tx = await informalProof.registerLender(deployer.address);
  await tx.wait();
  console.log('Test lender registered:', deployer.address);

  // Register gate as lender (so it can call proveIncome)
  console.log('\nRegistering gate as lender...');
  const tx2 = await informalProof.registerLender(gateAddress);
  await tx2.wait();
  console.log('Gate registered as lender:', gateAddress);

  console.log('\n=== Deployment Summary ===');
  console.log('InformalProof:', ipAddress);
  console.log('InformalProofGate:', gateAddress);
  console.log('Deployer (registered as lender):', deployer.address);
  console.log('\nVerification commands:');
  console.log(`npx hardhat verify --network ${hre.network.name} ${ipAddress}`);
  console.log(`npx hardhat verify --network ${hre.network.name} ${gateAddress} ${ipAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
