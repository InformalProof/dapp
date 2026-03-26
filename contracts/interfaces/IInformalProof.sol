// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import {euint64, InEuint64, ebool} from "@fhenixprotocol/cofhe-contracts/FHE.sol";

/**
 * @title IInformalProof
 * @notice Interface for the InformalProof contract
 */
interface IInformalProof {
    function registerWorker() external;

    function recordIncome(InEuint64 calldata encAmount) external;

    function proveIncome(address worker, uint64 threshold) external returns (ebool);

    function linkEscrow(bytes32 escrowId, address worker, uint64 threshold) external;

    function resetMonthlyIncome() external;

    function registeredWorkers(address) external view returns (bool);

    function registeredLenders(address) external view returns (bool);

    function escrowToWorker(bytes32) external view returns (address);

    function escrowToThreshold(bytes32) external view returns (uint64);
}
