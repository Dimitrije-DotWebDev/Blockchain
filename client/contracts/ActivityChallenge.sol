// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract ActivityChallenge {
    enum ChallengeType {
        Study,
        Training,
        Mixed
    }

    struct ActivityProof {
        bytes32 activityId;
        bytes32 contentHash;
        uint64 occurredAt;
        uint32 duration;
        uint8 activityType;
        uint8 intensity;
    }

    bytes32 public externalId;
    address public owner;
    uint64 public startTime;
    uint64 public endTime;
    ChallengeType public challengeType;
    bool private initialized;

    mapping(address => bool) public participants;
    mapping(address => uint64) public joinedAt;
    mapping(address => mapping(bytes32 => bytes32)) public activityRecordHash;
    mapping(address => uint256) public totalScore;

    constructor() {
        initialized = true;
    }

    event ParticipantJoined(address indexed participant, uint64 joinedAt);
    event ActivitySubmitted(
        address indexed participant,
        bytes32 indexed activityId,
        bytes32 contentHash,
        bytes32 recordHash,
        uint64 occurredAt,
        uint32 duration,
        uint8 activityType,
        uint8 intensity,
        uint256 score
    );

    function initialize(
        bytes32 externalId_,
        address owner_,
        ChallengeType challengeType_,
        uint64 startTime_,
        uint64 endTime_
    ) external {
        require(!initialized, "Already initialized");
        require(owner_ != address(0), "Invalid owner");
        require(startTime_ < endTime_, "Invalid period");

        initialized = true;
        externalId = externalId_;
        owner = owner_;
        challengeType = challengeType_;
        startTime = startTime_;
        endTime = endTime_;
    }

    modifier whileActive() {
        require(block.timestamp >= startTime, "Challenge not started");
        require(block.timestamp <= endTime, "Challenge ended");
        _;
    }

    function joinChallenge() external whileActive {
        _joinChallenge();
    }

    function joinAndSubmitActivities(
        ActivityProof[] calldata activities
    ) external whileActive {
        _joinChallenge();
        _submitActivities(activities);
    }

    function submitActivities(ActivityProof[] calldata activities) external whileActive {
        require(participants[msg.sender], "Not registered");
        _submitActivities(activities);
    }

    function _joinChallenge() private {
        require(!participants[msg.sender], "Already joined");

        participants[msg.sender] = true;
        joinedAt[msg.sender] = uint64(block.timestamp);

        emit ParticipantJoined(msg.sender, uint64(block.timestamp));
    }

    function _submitActivities(ActivityProof[] calldata activities) private {
        require(activities.length > 0 && activities.length <= 25, "Invalid batch size");

        for (uint256 i = 0; i < activities.length; i++) {
            ActivityProof calldata activity = activities[i];

            require(activity.occurredAt >= startTime, "Activity before challenge");
            require(activity.occurredAt <= endTime, "Activity after challenge");
            require(activity.duration > 0, "Invalid duration");
            require(activity.activityType <= uint8(ChallengeType.Training), "Invalid activity type");
            require(
                activity.activityType == uint8(ChallengeType.Study) ||
                (activity.intensity > 0 && activity.intensity <= 3),
                "Invalid intensity"
            );
            require(
                challengeType == ChallengeType.Mixed ||
                uint8(challengeType) == activity.activityType,
                "Activity type not allowed"
            );
            require(
                activityRecordHash[msg.sender][activity.activityId] == bytes32(0),
                "Activity already submitted"
            );

            uint256 score = activity.activityType == uint8(ChallengeType.Study)
                ? activity.duration
                : uint256(activity.duration) * activity.intensity;

            bytes32 recordHash = keccak256(
                abi.encode(
                    address(this),
                    msg.sender,
                    activity.activityId,
                    activity.contentHash,
                    activity.occurredAt,
                    activity.duration,
                    activity.activityType,
                    activity.intensity
                )
            );

            activityRecordHash[msg.sender][activity.activityId] = recordHash;
            totalScore[msg.sender] += score;

            emit ActivitySubmitted(
                msg.sender,
                activity.activityId,
                activity.contentHash,
                recordHash,
                activity.occurredAt,
                activity.duration,
                activity.activityType,
                activity.intensity,
                score
            );
        }
    }
}
