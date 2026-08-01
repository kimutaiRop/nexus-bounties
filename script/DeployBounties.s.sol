// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/NexusBounties.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract DeployBounties is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address usdcAddress = vm.envAddress("USDC_ADDRESS"); // Base Mainnet USDC: 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913

        vm.startBroadcast(deployerPrivateKey);

        NexusBounties bounties = new NexusBounties(usdcAddress);
        
        console.log("NexusBounties deployed to:", address(bounties));

        vm.stopBroadcast();
    }
}
