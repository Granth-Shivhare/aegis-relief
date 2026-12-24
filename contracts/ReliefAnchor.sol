// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// Stores fingerprints of the ReliefChain ledger. If someone later rewrites the
/// database and recomputes every hash, the rewritten head will not match these.
contract ReliefAnchor {
    address public immutable owner;

    event Anchored(bytes32 indexed head, uint256 entries, uint256 time);
    mapping(bytes32 => uint256) public anchoredAt;

    constructor() { owner = msg.sender; }

    function anchor(bytes32 head, uint256 entries) external {
        require(msg.sender == owner, "not owner");
        require(anchoredAt[head] == 0, "already anchored");
        anchoredAt[head] = block.timestamp;
        emit Anchored(head, entries, block.timestamp);
    }
}
