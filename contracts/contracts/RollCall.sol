// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title RollCall — On-chain event attendance tracker
contract RollCall {
    struct Event {
        address organizer;
        string name;
        string description;
        uint256 startAt;
        uint256 endAt;
        address[] attendees;
        mapping(address => bool) checked;
        bool exists;
    }

    uint256 public totalEvents;
    mapping(uint256 => Event) private events;
    mapping(address => uint256[]) public myEvents; // events user created
    mapping(address => uint256[]) public attended; // events user attended

    event EventCreated(uint256 indexed id, address organizer, string name, uint256 startAt);
    event CheckedIn(uint256 indexed id, address attendee, uint256 timestamp);

    function createEvent(
        string calldata name,
        string calldata description,
        uint256 startAt,
        uint256 endAt
    ) external returns (uint256) {
        require(bytes(name).length > 0, "No name");
        require(endAt > startAt, "Invalid time");
        uint256 id = totalEvents++;
        events[id].organizer = msg.sender;
        events[id].name = name;
        events[id].description = description;
        events[id].startAt = startAt;
        events[id].endAt = endAt;
        events[id].exists = true;
        myEvents[msg.sender].push(id);
        emit EventCreated(id, msg.sender, name, startAt);
        return id;
    }

    function checkIn(uint256 id) external {
        Event storage e = events[id];
        require(e.exists, "No event");
        require(block.timestamp >= e.startAt, "Not started");
        require(block.timestamp <= e.endAt, "Ended");
        require(!e.checked[msg.sender], "Already checked in");
        e.checked[msg.sender] = true;
        e.attendees.push(msg.sender);
        attended[msg.sender].push(id);
        emit CheckedIn(id, msg.sender, block.timestamp);
    }

    function getEvent(uint256 id) external view returns (
        address organizer, string memory name, string memory description,
        uint256 startAt, uint256 endAt, uint256 attendeeCount
    ) {
        Event storage e = events[id];
        return (e.organizer, e.name, e.description, e.startAt, e.endAt, e.attendees.length);
    }

    function getAttendees(uint256 id) external view returns (address[] memory) {
        return events[id].attendees;
    }

    function hasCheckedIn(uint256 id, address who) external view returns (bool) {
        return events[id].checked[who];
    }

    function getMyEventIds() external view returns (uint256[] memory) {
        return myEvents[msg.sender];
    }

    function getAttendedIds() external view returns (uint256[] memory) {
        return attended[msg.sender];
    }
}
