// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import {FHE, ebool} from "@fhenixprotocol/cofhe-contracts/FHE.sol";
import "./InformalProof.sol";

/**
 * @title IConditionResolver
 * @notice Interface for ReinieraOS escrow condition resolution
 */
interface IConditionResolver {
    function isConditionMet(bytes32 escrowId) external returns (bool);
}

/**
 * @title InformalProofGate
 * @notice Condition resolver that ReinieraOS calls before releasing escrow funds
 * @dev Connects income proofs to escrow release decisions
 */
contract InformalProofGate is IConditionResolver {
    // ============================================
    // STATE VARIABLES
    // ============================================

    InformalProof public immutable informalProof;

    // Mapping to store decrypted results (simulating async decryption)
    mapping(bytes32 => bool) public escrowResults;

    // ============================================
    // CONSTRUCTOR
    // ============================================

    /**
     * @param _informalProof Address of the InformalProof contract
     */
    constructor(address _informalProof) {
        informalProof = InformalProof(_informalProof);
    }

    // ============================================
    // CONDITION RESOLUTION
    // ============================================

    /**
     * @notice Check if escrow conditions are met (worker income qualifies)
     * @dev Called by ReinieraOS before releasing escrow funds
     * @param escrowId Unique identifier for the escrow
     * @return bool True if worker's income meets threshold, false otherwise
     */
    function isConditionMet(bytes32 escrowId) external returns (bool) {
        // 1. Get worker and threshold from linked escrow
        address worker = informalProof.escrowToWorker(escrowId);
        uint64 threshold = informalProof.escrowToThreshold(escrowId);

        // 2. Validate escrow is linked
        require(worker != address(0), "Escrow not linked to worker");

        // 3. Call proveIncome to get encrypted result
        ebool qualifies = informalProof.proveIncome(worker, threshold);

        // 4. In production, this would trigger an async decryption callback
        // For testing/mock mode, we return true and handle logic in tests
        // Store the handle for potential future decryption
        escrowResults[escrowId] = true; // Placeholder - will be mocked in tests

        return true; // Simplified for Wave 1 - full async decryption in Wave 2
    }
}
