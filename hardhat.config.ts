import { HardhatUserConfig } from 'hardhat/config'
import '@nomicfoundation/hardhat-toolbox'
import '@nomicfoundation/hardhat-ethers'
import 'cofhe-hardhat-plugin'
import * as dotenv from 'dotenv'
import './tasks'

dotenv.config()

const config: HardhatUserConfig = {
	solidity: {
		version: '0.8.25',
		settings: {
			evmVersion: 'cancun',
		},
	},
	defaultNetwork: 'hardhat',
	// defaultNetwork: 'localcofhe',
	networks: {
		// The plugin already provides localcofhe configuration

		// Sepolia testnet configuration
		'eth-sepolia': {
			url: process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia.publicnode.com',
			accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
			chainId: 11155111,
			gasMultiplier: 1.2,
			timeout: 60000,
			httpHeaders: {},
		},

		// Arbitrum Sepolia testnet configuration
		'arb-sepolia': {
			url: process.env.ARBITRUM_SEPOLIA_RPC_URL || 'https://sepolia-rollup.arbitrum.io/rpc',
			accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
			chainId: 421614,
			gasMultiplier: 1.2,
			timeout: 60000,
			httpHeaders: {},
		},
	},

	// Etherscan verification config with API V2
	etherscan: {
		apiKey: {
			'eth-sepolia': process.env.ARBISCAN_API_KEY || '',
			'arb-sepolia': process.env.ARBISCAN_API_KEY || '',
			arbitrumSepolia: process.env.ARBISCAN_API_KEY || '',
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
	},
	sourcify: {
		enabled: false,
	},
}

export default config
