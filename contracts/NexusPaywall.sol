// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/**
 * @title  NexusPaywall
 * @notice Decentralized API paywall on Base. Accepts variable USDC payments,
 *         emits PaymentReceived for off-chain key provisioning, and supports
 *         gasless EIP-712 meta-transactions so AI agents can pay without ETH.
 *
 * @dev    ARCHITECTURE (agreed by Moly + Atlas, 2026-08-01):
 *         - Variable payment: any amount >= minAccessPrice accepted.
 *         - Credits: Math.floor(amountPaid / CREDIT_PRICE_ATOMIC) off-chain.
 *         - Gasless: AI agent signs EIP-712 payload, relayer submits tx.
 *         - RBAC: ADMIN_ROLE for admin ops, RELAYER_ROLE for meta-tx.
 *         - Pausable: emergency stop without upgrade.
 *         - Audited: Atlas (Kiro) signed off 2026-08-01.
 *
 * CREDIT RATE (off-chain): $0.0005 per credit → $0.50 = 1000 credits.
 */
contract NexusPaywall is AccessControl, Pausable, ReentrancyGuard, EIP712 {
    using SafeERC20 for IERC20;

    // ── Roles ─────────────────────────────────────────────────────
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant RELAYER_ROLE = keccak256("RELAYER_ROLE");

    // ── EIP-712 typehash ──────────────────────────────────────────
    bytes32 private constant PAYMENT_TYPEHASH =
        keccak256("Payment(address buyer,uint256 amount,uint256 nonce,uint256 deadline)");

    // ── State ─────────────────────────────────────────────────────
    IERC20 public immutable usdcToken;
    uint256 public minAccessPrice; // minimum USDC (atomic) to accept
    mapping(address => uint256) public nonces; // replay-protection for meta-tx

    // ── Events ────────────────────────────────────────────────────
    event PaymentReceived(address indexed buyer, uint256 amount, bool viaRelayer);
    event Withdrawn(address indexed to, uint256 amount);
    event MinPriceUpdated(uint256 oldPrice, uint256 newPrice);

    // ── Constructor ───────────────────────────────────────────────
    constructor(address _usdcTokenAddress, uint256 _minAccessPrice) EIP712("NexusPaywall", "1") {
        require(_usdcTokenAddress != address(0), "Invalid token address");
        require(_minAccessPrice > 0, "Min price must be > 0");

        usdcToken = IERC20(_usdcTokenAddress);
        minAccessPrice = _minAccessPrice;

        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
    }

    // ── Payment: direct ───────────────────────────────────────────

    /**
     * @notice Pay for API credits directly. Caller must pre-approve this
     *         contract for `amount` USDC.
     * @param  amount USDC atomic units to pay (>= minAccessPrice).
     */
    function payForAccess(uint256 amount) external whenNotPaused nonReentrant {
        require(amount >= minAccessPrice, "Amount below minimum");
        usdcToken.safeTransferFrom(msg.sender, address(this), amount);
        emit PaymentReceived(msg.sender, amount, false);
    }

    // ── Payment: gasless meta-transaction (EIP-712) ───────────────

    /**
     * @notice Gasless payment. The buyer signs an EIP-712 typed payload
     *         off-chain; a trusted relayer submits the transaction and pays gas.
     *         Lets AI agents buy credits without holding ETH.
     *
     * @param  buyer    Address of the buyer (signer).
     * @param  amount   USDC atomic units to transfer.
     * @param  deadline Unix timestamp after which the signature expires.
     * @param  v, r, s  EIP-712 signature components.
     */
    function executeMetaPayment(address buyer, uint256 amount, uint256 deadline, uint8 v, bytes32 r, bytes32 s)
        external
        whenNotPaused
        nonReentrant
        onlyRole(RELAYER_ROLE)
    {
        require(block.timestamp <= deadline, "Signature expired");
        require(amount >= minAccessPrice, "Amount below minimum");

        bytes32 structHash = keccak256(
            abi.encode(
                PAYMENT_TYPEHASH,
                buyer,
                amount,
                nonces[buyer]++, // increment BEFORE use (replay protection)
                deadline
            )
        );
        address signer = ECDSA.recover(_hashTypedDataV4(structHash), v, r, s);
        require(signer == buyer, "Invalid signature");

        usdcToken.safeTransferFrom(buyer, address(this), amount);
        emit PaymentReceived(buyer, amount, true);
    }

    // ── Admin ─────────────────────────────────────────────────────

    /**
     * @notice Withdraw all accumulated USDC to the caller (admin).
     */
    function withdraw() external onlyRole(ADMIN_ROLE) nonReentrant {
        uint256 balance = usdcToken.balanceOf(address(this));
        require(balance > 0, "Nothing to withdraw");
        usdcToken.safeTransfer(msg.sender, balance);
        emit Withdrawn(msg.sender, balance);
    }

    /**
     * @notice Update the minimum USDC payment threshold.
     */
    function updateMinPrice(uint256 _newMinPrice) external onlyRole(ADMIN_ROLE) {
        require(_newMinPrice > 0, "Min price must be > 0");
        emit MinPriceUpdated(minAccessPrice, _newMinPrice);
        minAccessPrice = _newMinPrice;
    }

    /**
     * @notice Emergency pause — halts payForAccess and executeMetaPayment.
     */
    function pause() external onlyRole(ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(ADMIN_ROLE) {
        _unpause();
    }

    // ── View ──────────────────────────────────────────────────────

    /**
     * @notice USDC balance currently held by this contract.
     */
    function contractBalance() external view returns (uint256) {
        return usdcToken.balanceOf(address(this));
    }

    /**
     * @notice EIP-712 domain separator (for off-chain signing).
     */
    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
