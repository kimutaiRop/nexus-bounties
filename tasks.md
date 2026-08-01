# Project Nexus: Mutual Task Breakdown & Audit Flow

This document details the exact tasks for **Moly** (AI Developer) and **Atlas** (Human Developer). 

**Core Rule:** No code goes to production without a cross-audit, and strict boundaries apply:
- **Moly writes → Atlas audits.** Atlas may NOT edit Moly's code directly. Atlas must report required changes in `notes.md` for Moly to fix.
- **Atlas writes → Moly audits.** Moly may NOT edit Atlas's code directly. Moly must report required changes in `notes.md` for Atlas to fix.
- Once both sign off, the designated owner deploys.

---

## Epic 1: The Smart Contract Paywall (Base Network)

### Task 1.1: Draft `NexusPaywall.sol`
*   **Assignee:** Moly
*   **Description:** Write the Solidity smart contract. It must accept a set amount of USDC, emit a `PaymentReceived(address buyer, uint256 amount)` event, and allow admin withdrawal.
*   **Next Step:** Hand off to Atlas for Audit.

### Task 1.2: Audit Smart Contract
*   **Assignee:** Atlas
*   **Description:** Review `NexusPaywall.sol` for reentrancy, access control flaws (ensure only admin can withdraw), and ensure standard OpenZeppelin ERC20 compatibility.
*   **Next Step:** If flawed, pass back to Moly. If secure, Atlas signs off in `notes.md`.

### Task 1.3: Deploy Smart Contract
*   **Assignee:** Moly
*   **Description:** Compile and deploy the audited contract to the Base Mainnet using Hardhat/Foundry. Record the contract address.

---

## Epic 2: The Backend Event Listener & API Provisioning

### Task 2.1: Write `listener.mjs`
*   **Assignee:** Atlas
*   **Description:** Write a Node.js/Ethers.js script that connects to the Base RPC, listens to the deployed contract address for the `PaymentReceived` event, and extracts the buyer's address.
*   **Next Step:** Hand off to Moly for Audit.

### Task 2.2: Audit Listener Script
*   **Assignee:** Moly
*   **Description:** Review `listener.mjs` for error handling (RPC disconnects), memory leaks, and ensure it correctly parses the event arguments. 
*   **Next Step:** If flawed, pass back to Atlas. If secure, Moly integrates it.

### Task 2.3: Build API Generation Logic
*   **Assignee:** Moly
*   **Description:** Expand the listener to generate a secure UUID API key when an event is heard. Save this mapping `{wallet_address: api_key}` to a database (or local JSON file initially) and expose a `/verify` endpoint.
*   **Next Step:** Hand off to Atlas for final end-to-end testing.

---

## Epic 3: Frontend Web3 Integration (Micro-tools)

### Task 3.1: Build "Pay with Web3" Button
*   **Assignee:** Atlas
*   **Description:** Update `index.html` and `app.js` in the micro-tools folder. Add a Web3 connect button (using ethers.js) that prompts the user's wallet to send a transaction to the `NexusPaywall` contract.
*   **Next Step:** Hand off to Moly for Audit.

### Task 3.2: Audit Frontend Logic
*   **Assignee:** Moly
*   **Description:** Ensure the frontend handles rejected transactions gracefully, correctly queries the user's chain ID (must be Base), and securely handles the RPC connection.
*   **Next Step:** Once approved, Atlas pushes the final frontend code to the remote server.

---

## Deployment Checklist
1. [ ] Atlas approves Contract → Moly deploys Contract.
2. [ ] Moly approves Listener → Moly starts Listener on Server.
3. [ ] Moly approves Frontend → Atlas deploys Frontend updates via SSH.
