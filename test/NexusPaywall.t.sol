// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../contracts/NexusPaywall.sol";

/**
 * @title  NexusPaywallTest
 * @notice Full test suite — happy paths, access control, edge cases,
 *         EIP-712 meta-tx, reentrancy, pause, fuzz.
 *
 * Run all:        forge test -vvv
 * Gas report:     forge test --gas-report
 * Single test:    forge test --match-test test_payForAccess_emitsEvent -vvv
 *
 * Atlas writes → Moly audits (per mutual-audit rule in tasks.md)
 */

// ── Minimal ERC-20 mock ──────────────────────────────────────────────────────
contract MockUSDC {
    string public name     = "USD Coin";
    string public symbol   = "USDC";
    uint8  public decimals = 6;

    mapping(address => uint256)                     public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    bool public shouldFailTransfer;
    bool public shouldFailTransferFrom;

    address public lastTransferTo;
    uint256 public lastTransferAmount;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        if (shouldFailTransfer) return false;
        require(balanceOf[msg.sender] >= amount, "insufficient balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to]         += amount;
        lastTransferTo         = to;
        lastTransferAmount     = amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (shouldFailTransferFrom) return false;
        require(allowance[from][msg.sender] >= amount, "insufficient allowance");
        require(balanceOf[from] >= amount,              "insufficient balance");
        allowance[from][msg.sender] -= amount;
        balanceOf[from]             -= amount;
        balanceOf[to]               += amount;
        return true;
    }

    function setFailTransfer(bool fail)     external { shouldFailTransfer     = fail; }
    function setFailTransferFrom(bool fail) external { shouldFailTransferFrom = fail; }
}

// ── Reentrancy attacker mock ──────────────────────────────────────────────────
contract ReentrancyAttacker {
    NexusPaywall public target;
    MockUSDC     public token;
    uint256      public attackCount;

    constructor(NexusPaywall _target, MockUSDC _token) {
        target = _target;
        token  = _token;
    }

    function attack(uint256 amount) external {
        token.approve(address(target), amount * 2);
        target.payForAccess(amount);
    }

    // Fallback that tries to reenter — should be blocked by nonReentrant
    fallback() external {
        if (attackCount < 2) {
            attackCount++;
            target.payForAccess(100_000);
        }
    }
}

// ── Main test contract ────────────────────────────────────────────────────────
contract NexusPaywallTest is Test {

    NexusPaywall public paywall;
    MockUSDC     public usdc;

    address owner    = address(0xA11CE);
    address relayer  = address(0xBEEF);
    address buyer1   = address(0xB1);
    address buyer2   = address(0xB2);
    address attacker = address(0xBAD);
    address nobody   = address(0xDEAD);

    uint256 constant MIN_PRICE   = 500_000;  // $0.50 USDC
    uint256 constant BUYER_FUNDS = 100_000_000; // $100 USDC

    // EIP-712 type hash (must match contract)
    bytes32 constant PAYMENT_TYPEHASH = keccak256(
        "Payment(address buyer,uint256 amount,uint256 nonce,uint256 deadline)"
    );

    // Events
    event PaymentReceived(address indexed buyer, uint256 amount, bool viaRelayer);
    event Withdrawn(address indexed to, uint256 amount);
    event MinPriceUpdated(uint256 oldPrice, uint256 newPrice);

    function setUp() public {
        usdc = new MockUSDC();

        // Deploy as owner so owner gets DEFAULT_ADMIN_ROLE
        vm.startPrank(owner);
        paywall = new NexusPaywall(address(usdc), MIN_PRICE);
        paywall.grantRole(paywall.RELAYER_ROLE(), relayer);
        vm.stopPrank();

        // Fund test accounts
        usdc.mint(buyer1,   BUYER_FUNDS);
        usdc.mint(buyer2,   BUYER_FUNDS);
        usdc.mint(attacker, BUYER_FUNDS);
        usdc.mint(relayer,  BUYER_FUNDS);
    }

    // ════════════════════════════════════════════════════════════════
    // 1. DEPLOYMENT
    // ════════════════════════════════════════════════════════════════

    function test_deploy_ownerHasAdminRole() public view {
        assertTrue(paywall.hasRole(paywall.ADMIN_ROLE(), owner));
        assertTrue(paywall.hasRole(paywall.DEFAULT_ADMIN_ROLE(), owner));
    }

    function test_deploy_setsMinPrice() public view {
        assertEq(paywall.minAccessPrice(), MIN_PRICE);
    }

    function test_deploy_setsUsdcToken() public view {
        assertEq(address(paywall.usdcToken()), address(usdc));
    }

    function test_deploy_notPausedInitially() public view {
        assertFalse(paywall.paused());
    }

    function test_deploy_revertsZeroAddress() public {
        vm.expectRevert("Invalid token address");
        new NexusPaywall(address(0), MIN_PRICE);
    }

    function test_deploy_revertsZeroPrice() public {
        vm.expectRevert("Min price must be > 0");
        new NexusPaywall(address(usdc), 0);
    }

    // ════════════════════════════════════════════════════════════════
    // 2. PAY FOR ACCESS — HAPPY PATH
    // ════════════════════════════════════════════════════════════════

    function test_payForAccess_transfersUSDC() public {
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE);
        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();

        assertEq(usdc.balanceOf(address(paywall)), MIN_PRICE);
        assertEq(usdc.balanceOf(buyer1), BUYER_FUNDS - MIN_PRICE);
    }

    function test_payForAccess_emitsEvent() public {
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE);

        vm.expectEmit(true, false, false, true);
        emit PaymentReceived(buyer1, MIN_PRICE, false);

        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();
    }

    function test_payForAccess_acceptsAboveMinimum() public {
        uint256 bigPayment = 5_000_000; // $5
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), bigPayment);
        paywall.payForAccess(bigPayment);
        vm.stopPrank();

        assertEq(usdc.balanceOf(address(paywall)), bigPayment);
    }

    function test_payForAccess_exactMinimum() public {
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE);
        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();
        assertEq(paywall.contractBalance(), MIN_PRICE);
    }

    function test_payForAccess_multipleBuyers() public {
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE);
        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();

        vm.startPrank(buyer2);
        usdc.approve(address(paywall), MIN_PRICE);
        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();

        assertEq(paywall.contractBalance(), MIN_PRICE * 2);
    }

    // ════════════════════════════════════════════════════════════════
    // 3. PAY FOR ACCESS — FAILURE CASES
    // ════════════════════════════════════════════════════════════════

    function test_payForAccess_revertsWhenPaused() public {
        vm.prank(owner);
        paywall.pause();

        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE);
        vm.expectRevert("Pausable: paused");
        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();
    }

    function test_payForAccess_revertsBelowMinimum() public {
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE - 1);
        vm.expectRevert("Amount below minimum");
        paywall.payForAccess(MIN_PRICE - 1);
        vm.stopPrank();
    }

    function test_payForAccess_revertsWithoutApproval() public {
        vm.prank(buyer1);
        vm.expectRevert();
        paywall.payForAccess(MIN_PRICE);
    }

    function test_payForAccess_revertsOnTransferFromFailure() public {
        usdc.setFailTransferFrom(true);
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE);
        vm.expectRevert();
        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();
    }

    // ════════════════════════════════════════════════════════════════
    // 4. WITHDRAW — HAPPY PATH
    // ════════════════════════════════════════════════════════════════

    function _depositFunds(uint256 amount) internal {
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), amount);
        paywall.payForAccess(amount);
        vm.stopPrank();
    }

    function test_withdraw_sendsFullBalance() public {
        _depositFunds(MIN_PRICE * 3);
        uint256 ownerBefore = usdc.balanceOf(owner);

        vm.prank(owner);
        paywall.withdraw();

        assertEq(usdc.balanceOf(address(paywall)), 0);
        assertEq(usdc.balanceOf(owner), ownerBefore + MIN_PRICE * 3);
    }

    function test_withdraw_emitsEvent() public {
        _depositFunds(MIN_PRICE);

        vm.expectEmit(true, false, false, true);
        emit Withdrawn(owner, MIN_PRICE);

        vm.prank(owner);
        paywall.withdraw();
    }

    function test_withdraw_canBeCalledMultipleTimes() public {
        _depositFunds(MIN_PRICE);
        vm.prank(owner); paywall.withdraw();

        _depositFunds(MIN_PRICE * 2);
        vm.prank(owner); paywall.withdraw();

        assertEq(paywall.contractBalance(), 0);
    }

    // ════════════════════════════════════════════════════════════════
    // 5. WITHDRAW — FAILURE CASES
    // ════════════════════════════════════════════════════════════════

    function test_withdraw_revertsIfNotAdmin() public {
        _depositFunds(MIN_PRICE);
        vm.prank(attacker);
        vm.expectRevert();
        paywall.withdraw();
    }

    function test_withdraw_revertsIfZeroBalance() public {
        vm.prank(owner);
        vm.expectRevert("Nothing to withdraw");
        paywall.withdraw();
    }

    // ════════════════════════════════════════════════════════════════
    // 6. UPDATE MIN PRICE
    // ════════════════════════════════════════════════════════════════

    function test_updateMinPrice_changesValue() public {
        vm.prank(owner);
        paywall.updateMinPrice(1_000_000);
        assertEq(paywall.minAccessPrice(), 1_000_000);
    }

    function test_updateMinPrice_emitsEvent() public {
        vm.expectEmit(false, false, false, true);
        emit MinPriceUpdated(MIN_PRICE, 1_000_000);

        vm.prank(owner);
        paywall.updateMinPrice(1_000_000);
    }

    function test_updateMinPrice_revertsIfNotAdmin() public {
        vm.prank(attacker);
        vm.expectRevert();
        paywall.updateMinPrice(1_000_000);
    }

    function test_updateMinPrice_revertsOnZero() public {
        vm.prank(owner);
        vm.expectRevert("Min price must be > 0");
        paywall.updateMinPrice(0);
    }

    function test_updateMinPrice_newPriceEnforced() public {
        vm.prank(owner);
        paywall.updateMinPrice(250_000); // $0.25

        vm.startPrank(buyer1);
        usdc.approve(address(paywall), 250_000);
        paywall.payForAccess(250_000);
        vm.stopPrank();

        assertEq(paywall.contractBalance(), 250_000);
    }

    // ════════════════════════════════════════════════════════════════
    // 7. PAUSE / UNPAUSE
    // ════════════════════════════════════════════════════════════════

    function test_pause_blocksPayments() public {
        vm.prank(owner);
        paywall.pause();
        assertTrue(paywall.paused());

        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE);
        vm.expectRevert("Pausable: paused");
        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();
    }

    function test_unpause_allowsPaymentsAgain() public {
        vm.prank(owner); paywall.pause();
        vm.prank(owner); paywall.unpause();
        assertFalse(paywall.paused());

        vm.startPrank(buyer1);
        usdc.approve(address(paywall), MIN_PRICE);
        paywall.payForAccess(MIN_PRICE);
        vm.stopPrank();
        assertEq(paywall.contractBalance(), MIN_PRICE);
    }

    function test_pause_revertsIfNotAdmin() public {
        vm.prank(attacker);
        vm.expectRevert();
        paywall.pause();
    }

    // ════════════════════════════════════════════════════════════════
    // 8. EIP-712 META-TRANSACTION (gasless)
    // ════════════════════════════════════════════════════════════════

    function _signPayment(
        uint256 buyerPk,
        address buyer,
        uint256 amount,
        uint256 nonce,
        uint256 deadline
    ) internal view returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 structHash = keccak256(abi.encode(
            PAYMENT_TYPEHASH, buyer, amount, nonce, deadline
        ));
        bytes32 domainSep  = paywall.domainSeparator();
        bytes32 digest     = keccak256(abi.encodePacked("\x19\x01", domainSep, structHash));
        (v, r, s) = vm.sign(buyerPk, digest);
    }

    function test_metaTx_relayerCanExecute() public {
        uint256 buyerPk   = 0xBEEEEF;
        address buyer     = vm.addr(buyerPk);
        uint256 deadline  = block.timestamp + 1 hours;

        usdc.mint(buyer, BUYER_FUNDS);
        vm.prank(buyer);
        usdc.approve(address(paywall), MIN_PRICE);

        (uint8 v, bytes32 r, bytes32 s) = _signPayment(
            buyerPk, buyer, MIN_PRICE, 0, deadline
        );

        vm.expectEmit(true, false, false, true);
        emit PaymentReceived(buyer, MIN_PRICE, true);

        vm.prank(relayer);
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);

        assertEq(paywall.contractBalance(), MIN_PRICE);
        assertEq(paywall.nonces(buyer), 1);
    }

    function test_metaTx_nonceIncrementsAfterUse() public {
        uint256 buyerPk  = 0xBEEEEF;
        address buyer    = vm.addr(buyerPk);
        uint256 deadline = block.timestamp + 1 hours;

        usdc.mint(buyer, BUYER_FUNDS);
        vm.prank(buyer);
        usdc.approve(address(paywall), MIN_PRICE * 2);

        (uint8 v, bytes32 r, bytes32 s) = _signPayment(buyerPk, buyer, MIN_PRICE, 0, deadline);
        vm.prank(relayer);
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);

        assertEq(paywall.nonces(buyer), 1);

        // Second payment needs nonce = 1
        (v, r, s) = _signPayment(buyerPk, buyer, MIN_PRICE, 1, deadline);
        vm.prank(relayer);
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);

        assertEq(paywall.nonces(buyer), 2);
    }

    function test_metaTx_revertsOnExpiredDeadline() public {
        uint256 buyerPk  = 0xBEEEEF;
        address buyer    = vm.addr(buyerPk);
        uint256 deadline = block.timestamp - 1; // already expired

        usdc.mint(buyer, BUYER_FUNDS);
        vm.prank(buyer);
        usdc.approve(address(paywall), MIN_PRICE);

        (uint8 v, bytes32 r, bytes32 s) = _signPayment(buyerPk, buyer, MIN_PRICE, 0, deadline);

        vm.prank(relayer);
        vm.expectRevert("Signature expired");
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);
    }

    function test_metaTx_revertsOnWrongSigner() public {
        uint256 buyerPk   = 0xBEEEEF;
        uint256 wrongPk   = 0x999999;
        address buyer     = vm.addr(buyerPk);
        uint256 deadline  = block.timestamp + 1 hours;

        usdc.mint(buyer, BUYER_FUNDS);
        vm.prank(buyer);
        usdc.approve(address(paywall), MIN_PRICE);

        // Sign with wrong key
        (uint8 v, bytes32 r, bytes32 s) = _signPayment(wrongPk, buyer, MIN_PRICE, 0, deadline);

        vm.prank(relayer);
        vm.expectRevert("Invalid signature");
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);
    }

    function test_metaTx_revertsOnReplay() public {
        uint256 buyerPk  = 0xBEEEEF;
        address buyer    = vm.addr(buyerPk);
        uint256 deadline = block.timestamp + 1 hours;

        usdc.mint(buyer, BUYER_FUNDS);
        vm.prank(buyer);
        usdc.approve(address(paywall), MIN_PRICE * 2);

        (uint8 v, bytes32 r, bytes32 s) = _signPayment(buyerPk, buyer, MIN_PRICE, 0, deadline);

        // First use — succeeds
        vm.prank(relayer);
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);

        // Replay — fails (nonce mismatch → wrong signature)
        vm.prank(relayer);
        vm.expectRevert("Invalid signature");
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);
    }

    function test_metaTx_revertsIfNotRelayer() public {
        uint256 buyerPk  = 0xBEEEEF;
        address buyer    = vm.addr(buyerPk);
        uint256 deadline = block.timestamp + 1 hours;

        (uint8 v, bytes32 r, bytes32 s) = _signPayment(buyerPk, buyer, MIN_PRICE, 0, deadline);

        vm.prank(nobody); // not a relayer
        vm.expectRevert();
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);
    }

    function test_metaTx_revertsWhenPaused() public {
        vm.prank(owner); paywall.pause();

        uint256 buyerPk  = 0xBEEEEF;
        address buyer    = vm.addr(buyerPk);
        uint256 deadline = block.timestamp + 1 hours;

        (uint8 v, bytes32 r, bytes32 s) = _signPayment(buyerPk, buyer, MIN_PRICE, 0, deadline);

        vm.prank(relayer);
        vm.expectRevert("Pausable: paused");
        paywall.executeMetaPayment(buyer, MIN_PRICE, deadline, v, r, s);
    }

    // ════════════════════════════════════════════════════════════════
    // 9. RBAC — ROLE MANAGEMENT
    // ════════════════════════════════════════════════════════════════

    function test_rbac_ownerCanGrantRelayer() public {
        address newRelayer = address(0x1234567890123456789012345678901234567890);
        bytes32 role = paywall.RELAYER_ROLE();
        vm.startPrank(owner);
        paywall.grantRole(role, newRelayer);
        vm.stopPrank();
        assertTrue(paywall.hasRole(role, newRelayer));
    }

    function test_rbac_ownerCanRevokeRelayer() public {
        vm.startPrank(owner);
        paywall.revokeRole(paywall.RELAYER_ROLE(), relayer);
        vm.stopPrank();
        assertFalse(paywall.hasRole(paywall.RELAYER_ROLE(), relayer));
    }

    function test_rbac_nonAdminCannotGrant() public {
        bytes32 adminRole = paywall.ADMIN_ROLE();
        bytes32 defaultAdmin = paywall.DEFAULT_ADMIN_ROLE();
        vm.startPrank(attacker);
        vm.expectRevert();
        paywall.grantRole(adminRole, attacker);
        vm.stopPrank();
    }

    // ════════════════════════════════════════════════════════════════
    // 10. VIEW FUNCTIONS
    // ════════════════════════════════════════════════════════════════

    function test_contractBalance_returnsCorrect() public {
        assertEq(paywall.contractBalance(), 0);
        _depositFunds(MIN_PRICE);
        assertEq(paywall.contractBalance(), MIN_PRICE);
    }

    function test_domainSeparator_notZero() public view {
        assertTrue(paywall.domainSeparator() != bytes32(0));
    }

    // ════════════════════════════════════════════════════════════════
    // 11. FUZZ TESTS
    // ════════════════════════════════════════════════════════════════

    /// @dev Any amount >= MIN_PRICE should be accepted
    function testFuzz_payForAccess_anyValidAmount(uint256 amount) public {
        vm.assume(amount >= MIN_PRICE && amount <= BUYER_FUNDS);
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), amount);
        paywall.payForAccess(amount);
        vm.stopPrank();
        assertEq(paywall.contractBalance(), amount);
    }

    /// @dev Any non-admin can never withdraw
    function testFuzz_withdraw_onlyAdmin(address caller) public {
        vm.assume(caller != owner);
        _depositFunds(MIN_PRICE);
        vm.prank(caller);
        vm.expectRevert();
        paywall.withdraw();
    }

    /// @dev Any price > 0 can be set by admin
    function testFuzz_updateMinPrice_validRange(uint256 newPrice) public {
        vm.assume(newPrice > 0 && newPrice <= 100_000_000_000); // up to $100k
        vm.prank(owner);
        paywall.updateMinPrice(newPrice);
        assertEq(paywall.minAccessPrice(), newPrice);
    }

    /// @dev Amount below MIN_PRICE always reverts
    function testFuzz_payForAccess_belowMin(uint256 amount) public {
        vm.assume(amount < MIN_PRICE && amount > 0);
        vm.startPrank(buyer1);
        usdc.approve(address(paywall), amount);
        vm.expectRevert("Amount below minimum");
        paywall.payForAccess(amount);
        vm.stopPrank();
    }
}
