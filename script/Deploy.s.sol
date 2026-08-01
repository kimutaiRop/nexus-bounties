// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/NexusPaywall.sol";

/**
 * @title  DeployNexusPaywall
 * @notice Foundry deploy script for the canonical NexusPaywall on Base.
 *
 * USAGE
 * ─────
 * Dry run (no broadcast):
 *   forge script script/Deploy.s.sol --rpc-url base --private-key $PRIVATE_KEY
 *
 * Live deploy + verify on Base Mainnet:
 *   forge script script/Deploy.s.sol \
 *     --rpc-url base \
 *     --private-key $PRIVATE_KEY \
 *     --broadcast \
 *     --verify \
 *     --etherscan-api-key $BASESCAN_API_KEY
 *
 * Deploy to Base Sepolia (testnet first):
 *   forge script script/Deploy.s.sol \
 *     --rpc-url base_sepolia \
 *     --private-key $PRIVATE_KEY \
 *     --broadcast
 *
 * ENV VARS
 * ────────
 *   PRIVATE_KEY        deployer key (hex, no 0x prefix)
 *   BASESCAN_API_KEY   for verification (optional on testnet)
 *
 * ADDRESSES
 * ─────────
 *   Base Mainnet USDC : 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
 *   Base Sepolia USDC : 0x036CbD53842c5426634e7929541eC2318f3dCF7e
 *   MIN_ACCESS_PRICE  : 500000 = $0.50 USDC (6 decimals)
 */
contract DeployNexusPaywall is Script {

    address constant USDC_MAINNET = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;
    address constant USDC_SEPOLIA = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;
    uint256 constant MIN_PRICE    = 500_000; // $0.50

    function run() external {
        uint256 pk      = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(pk);
        address usdc    = block.chainid == 8453 ? USDC_MAINNET : USDC_SEPOLIA;

        vm.startBroadcast(pk);
        NexusPaywall paywall = new NexusPaywall(usdc, MIN_PRICE);
        vm.stopBroadcast();

        // Output for copy-paste into notes.md and listener.mjs
        string memory out = string.concat(
            "\n=== NexusPaywall Deployed ===",
            "\nChain:    ", vm.toString(block.chainid),
            "\nAddress:  ", vm.toString(address(paywall)),
            "\nDeployer: ", vm.toString(deployer),
            "\nUSDC:     ", vm.toString(usdc),
            "\nMinPrice: ", vm.toString(paywall.minAccessPrice()),
            "\n\nNext: paste contract address into listener.mjs and the frontend UI."
        );
        vm.writeLine("deploy-output.txt", out);
    }
}
