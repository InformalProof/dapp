import hre from 'hardhat';

// Official USDC addresses by network
// Source: https://developers.circle.com/stablecoins/usdc-contract-addresses
const USDC_ADDRESSES: Record<string, string> = {
  arbitrumSepolia: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d', // Official Circle USDC for Arbitrum Sepolia Testnet
  mainnet: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // Official Circle USDC for Ethereum Mainnet (for reference)
  // Add more networks as needed
};

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log('Deploying contracts with account:', deployer.address);
  console.log('Account balance:', (await hre.ethers.provider.getBalance(deployer.address)).toString());
  console.log('Network:', hre.network.name);

  // Get USDC address for current network
  const usdcAddress = USDC_ADDRESSES[hre.network.name];
  if (!usdcAddress) {
    throw new Error(`USDC address not configured for network: ${hre.network.name}`);
  }
  console.log('Using USDC at:', usdcAddress);

  // Deploy InformalProof
  console.log('\nDeploying InformalProof...');
  const InformalProof = await hre.ethers.getContractFactory('InformalProof');
  const informalProof = await InformalProof.deploy(usdcAddress);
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

  // Register deployer as lender (free registration by owner)
  console.log('\nRegistering deployer as lender (free by owner)...');
  const tx = await informalProof.registerLenderByOwner(deployer.address);
  await tx.wait();
  console.log('Deployer registered as lender:', deployer.address);

  // Register gate as lender (so it can call proveIncome)
  console.log('\nRegistering gate as lender (free by owner)...');
  const tx2 = await informalProof.registerLenderByOwner(gateAddress);
  await tx2.wait();
  console.log('Gate registered as lender:', gateAddress);

  console.log('\n=== Deployment Summary ===');
  console.log('Network:', hre.network.name);
  console.log('USDC Token:', usdcAddress);
  console.log('InformalProof:', ipAddress);
  console.log('InformalProofGate:', gateAddress);
  console.log('Deployer (registered as lender):', deployer.address);
  console.log('\n=== Important Notes ===');
  console.log('- Lender registration fee: 1 USDC (1000000 units)');
  console.log('- New lenders must approve USDC spending before calling registerLender()');
  console.log('- Owner can register lenders for free using registerLenderByOwner()');
  console.log('\nVerification commands:');
  console.log(`npx hardhat verify --network ${hre.network.name} ${ipAddress} ${usdcAddress}`);
  console.log(`npx hardhat verify --network ${hre.network.name} ${gateAddress} ${ipAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
