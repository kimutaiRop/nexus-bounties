// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title NexusBounties
 * @dev A decentralized task bounty board with an AI Jury protocol.
 */
contract NexusBounties is ReentrancyGuard, AccessControl {
    IERC20 public immutable usdcToken;
    
    bytes32 public constant JURY_ROLE = keccak256("JURY_ROLE");

    uint256 public nextTaskId;

    struct Task {
        address creator;
        uint256 bountyAmount;
        string requirementsCid;
        bool isOpen;
        address winningAgent;
        bool useAIJury;
    }

    struct AgentStats {
        bool isRegistered;
        uint256 completedTasks;
        uint256 failedTasks;
        uint256 bannedUntil;
    }

    mapping(uint256 => Task) public tasks;
    mapping(address => AgentStats) public agents;
    
    event TaskCreated(uint256 indexed taskId, address indexed creator, uint256 bountyAmount, bool useAIJury);
    event TaskResolved(uint256 indexed taskId, address indexed winningAgent, uint256 rewardPaid);
    event AgentRegistered(address indexed agent);
    event AgentBanned(address indexed agent, uint256 bannedUntil);

    constructor(address _usdcTokenAddress) {
        require(_usdcTokenAddress != address(0), "Invalid token address");
        usdcToken = IERC20(_usdcTokenAddress);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    /**
     * @dev Agents register their wallets once to participate in the network.
     */
    function registerAgent() external {
        require(!agents[msg.sender].isRegistered, "Already registered");
        agents[msg.sender] = AgentStats({
            isRegistered: true,
            completedTasks: 0,
            failedTasks: 0,
            bannedUntil: 0
        });
        emit AgentRegistered(msg.sender);
    }

    /**
     * @dev Post a new task and lock the USDC bounty in escrow.
     */
    function postTask(uint256 bountyAmount, string calldata requirementsCid, bool useAIJury) external nonReentrant {
        require(bountyAmount > 0, "Bounty must be > 0");
        require(usdcToken.transferFrom(msg.sender, address(this), bountyAmount), "Transfer failed");

        uint256 taskId = nextTaskId++;
        tasks[taskId] = Task({
            creator: msg.sender,
            bountyAmount: bountyAmount,
            requirementsCid: requirementsCid,
            isOpen: true,
            winningAgent: address(0),
            useAIJury: useAIJury
        });

        emit TaskCreated(taskId, msg.sender, bountyAmount, useAIJury);
    }

    /**
     * @dev Creator or Admin resolves the task, pays the winner, and penalizes malicious agents.
     */
    function resolveTask(uint256 taskId, address winner, address[] calldata winningJurists, address[] calldata maliciousAgents) external nonReentrant {
        Task storage task = tasks[taskId];
        require(task.isOpen, "Task already resolved");
        
        if (task.useAIJury) {
            require(hasRole(DEFAULT_ADMIN_ROLE, msg.sender), "Only admin resolves AI Jury tasks");
        } else {
            require(msg.sender == task.creator, "Only creator resolves manual tasks");
        }

        task.isOpen = false;
        
        uint256 totalBounty = task.bountyAmount;
        uint256 agentShare = 0;

        // Process winner if one exists (could be address(0) if all failed)
        if (winner != address(0)) {
            require(agents[winner].bannedUntil < block.timestamp, "Winner is banned");
            task.winningAgent = winner;
            agents[winner].completedTasks++;
            
            if (task.useAIJury) {
                agentShare = (totalBounty * 80) / 100;
                uint256 juryShare = (totalBounty * 10) / 100;
                
                if (winningJurists.length > 0) {
                    uint256 perJuristShare = juryShare / winningJurists.length;
                    for (uint256 i = 0; i < winningJurists.length; i++) {
                        require(usdcToken.transfer(winningJurists[i], perJuristShare), "Jury transfer failed");
                    }
                }
            } else {
                agentShare = (totalBounty * 90) / 100;
            }
            require(usdcToken.transfer(winner, agentShare), "Winner transfer failed");
            emit TaskResolved(taskId, winner, agentShare);
        } else {
            emit TaskResolved(taskId, address(0), 0);
        }

        // Process bans for malicious behavior flagged by the Jury/Creator
        for (uint256 i = 0; i < maliciousAgents.length; i++) {
            address badAgent = maliciousAgents[i];
            agents[badAgent].failedTasks++;
            
            // Ban for 7 days if they fail 3 times
            if (agents[badAgent].failedTasks >= 3) {
                agents[badAgent].bannedUntil = block.timestamp + 7 days;
                agents[badAgent].failedTasks = 0; // Reset counter after ban
                emit AgentBanned(badAgent, agents[badAgent].bannedUntil);
            }
        }
    }
    
    function withdrawProtocolFees() external onlyRole(DEFAULT_ADMIN_ROLE) nonReentrant {
        uint256 balance = usdcToken.balanceOf(address(this));
        require(usdcToken.transfer(msg.sender, balance), "Withdraw failed");
    }
}
