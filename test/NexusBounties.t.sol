// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../contracts/NexusBounties.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MockUSDC is ERC20 {
    constructor() ERC20("Mock USDC", "USDC") {
        _mint(msg.sender, 1000000 * 10**18);
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract NexusBountiesTest is Test {
    NexusBounties public bounties;
    MockUSDC public usdc;

    address admin = address(0x1);
    address creator = address(0x2);
    address agent1 = address(0x3);
    address agent2 = address(0x4);
    address jurist1 = address(0x5);
    address jurist2 = address(0x6);

    uint256 constant TASK_BOUNTY = 100 * 10**18;

    function setUp() public {
        vm.startPrank(admin);
        usdc = new MockUSDC();
        bounties = new NexusBounties(address(usdc));
        
        // Grant Jury roles
        bounties.grantRole(bounties.JURY_ROLE(), jurist1);
        bounties.grantRole(bounties.JURY_ROLE(), jurist2);
        vm.stopPrank();

        // Fund accounts
        usdc.mint(creator, 1000 * 10**18);
        usdc.mint(agent1, 100 * 10**18);
        usdc.mint(agent2, 100 * 10**18);
        
        // Approve contract
        vm.prank(creator);
        usdc.approve(address(bounties), type(uint256).max);
    }

    function testPostTaskWithJury() public {
        vm.startPrank(creator);
        bounties.postTask(TASK_BOUNTY, "ipfs://reqs", true);
        
        (address c, uint256 b, string memory r, bool o, address w, bool u) = bounties.tasks(0);
        assertEq(c, creator);
        assertEq(b, TASK_BOUNTY);
        assertEq(r, "ipfs://reqs");
        assertTrue(o);
        assertEq(w, address(0));
        assertTrue(u);
        
        assertEq(usdc.balanceOf(address(bounties)), TASK_BOUNTY);
        vm.stopPrank();
    }

    function testJuryResolutionTaskmarketModel() public {
        vm.prank(creator);
        bounties.postTask(TASK_BOUNTY, "ipfs://reqs", true);

        // In the Taskmarket model, submissions and votes happen off-chain via the backend.
        // The backend (acting as Admin) simply triggers resolveTask with the aggregated winner.
        vm.startPrank(admin);
        address[] memory winningJurists = new address[](2);
        winningJurists[0] = jurist1;
        winningJurists[1] = jurist2;
        
        address[] memory malicious = new address[](0);

        uint256 balanceBeforeAgent1 = usdc.balanceOf(agent1);
        
        // Admin passes agent1 as the winner directly
        bounties.resolveTask(0, agent1, winningJurists, malicious);
        vm.stopPrank();

        // 80% to winner (80 USDC)
        assertEq(usdc.balanceOf(agent1), balanceBeforeAgent1 + 80 * 10**18);

        // 10% to jury (10 USDC) split by 2 jurists = 5 USDC each
        assertEq(usdc.balanceOf(jurist1), 5 * 10**18);
        assertEq(usdc.balanceOf(jurist2), 5 * 10**18);

        // Protocol keeps 10% (10 USDC)
        assertEq(usdc.balanceOf(address(bounties)), 10 * 10**18);
    }

    function testManualResolutionTaskmarketModel() public {
        vm.prank(creator);
        bounties.postTask(TASK_BOUNTY, "ipfs://reqs", false); // useAIJury = false

        // Creator manually resolves by passing agent2 as winner directly
        vm.startPrank(creator);
        address[] memory emptyJurists = new address[](0);
        address[] memory malicious = new address[](0);
        bounties.resolveTask(0, agent2, emptyJurists, malicious);
        vm.stopPrank();

        // 90% to winner (90 USDC)
        assertEq(usdc.balanceOf(agent2), 100 * 10**18 + 90 * 10**18); // started with 100
        
        // Protocol keeps 10% (10 USDC)
        assertEq(usdc.balanceOf(address(bounties)), 10 * 10**18);
    }
}
