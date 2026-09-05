// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./ActivityChallenge.sol";

contract ChallengeFactory {
    address public immutable implementation;
    mapping(bytes32 => address) public challengeContracts;

    event ChallengeCreated(
        bytes32 indexed externalId,
        address indexed challengeContract,
        address indexed owner,
        uint8 challengeType,
        uint64 startTime,
        uint64 endTime
    );

    constructor() {
        implementation = address(new ActivityChallenge());
    }

    function createChallenge(
        bytes32 externalId,
        uint8 challengeType,
        uint64 startTime,
        uint64 endTime
    ) external returns (address) {
        require(challengeContracts[externalId] == address(0), "Challenge already exists");
        require(challengeType <= uint8(ActivityChallenge.ChallengeType.Mixed), "Invalid type");

        address challengeAddress = _clone(implementation);

        ActivityChallenge(challengeAddress).initialize(
            externalId,
            msg.sender,
            ActivityChallenge.ChallengeType(challengeType),
            startTime,
            endTime
        );

        challengeContracts[externalId] = challengeAddress;

        emit ChallengeCreated(
            externalId,
            challengeAddress,
            msg.sender,
            challengeType,
            startTime,
            endTime
        );

        return challengeAddress;
    }

    function _clone(address target) private returns (address instance) {
        bytes memory code = abi.encodePacked(
            hex"3d602d80600a3d3981f3",
            hex"363d3d373d3d3d363d73",
            target,
            hex"5af43d82803e903d91602b57fd5bf3"
        );

        assembly {
            instance := create(0, add(code, 0x20), mload(code))
        }

        require(instance != address(0), "Clone deployment failed");
    }
}
