// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/security/ReentrancyGuardUpgradeable.sol";
contract ArcSplitterV2 is
    Initializable,
    UUPSUpgradeable,
    OwnableUpgradeable,
    ReentrancyGuardUpgradeable
{
    // ─── Constants ───────────────────────────────────────────────────────────
    uint256 public constant BASIS_POINTS   = 10000;
    uint256 public constant MAX_RECIPIENTS = 20;
    uint256 public constant FEE_BPS        = 10;

    // ─── State ───────────────────────────────────────────────────────────────
    /// @custom:oz-upgrades-unsafe-allow state-variable-immutable
    address public immutable treasury;

    // ─── Events ──────────────────────────────────────────────────────────────
    event SplitExecuted(
        address indexed sender,
        uint256 totalSent,
        uint256 recipientTotal,
        uint256 feeAmount,
        address treasury,
        uint8   mode,
        address[] recipients,
        uint256[] amounts,
        uint256 timestamp
    );

    // ─── Constructor (sets immutable, disables initializers) ─────────────────
    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        treasury = 0xAbB8CfDb703d2300E0f35280C97ed364032106A8;
        _disableInitializers();
    }

    // ─── Initializer ─────────────────────────────────────────────────────────
    function initialize() external initializer {
        __Ownable_init();
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();
    }

    // ─── Upgrade Authorization ────────────────────────────────────────────────
    function _authorizeUpgrade(address newImplementation)
        internal
        override
        onlyOwner
    {}

    // ─── Split Fixed ──────────────────────────────────────────────────────────
    function splitFixed(
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external payable nonReentrant {
        uint256 len = recipients.length;

        require(msg.value > 0,               "No value sent");
        require(len > 0,                     "No recipients");
        require(len <= MAX_RECIPIENTS,       "Too many recipients");
        require(len == amounts.length,       "Length mismatch");

        // Sum amounts and validate in one loop
        uint256 recipientTotal;
        unchecked {
            for (uint256 i = 0; i < len; ++i) {
                require(recipients[i] != address(0), "Zero address");
                require(amounts[i] > 0,              "Zero amount");

                // Duplicate check
                for (uint256 j = 0; j < i; ++j) {
                    require(recipients[i] != recipients[j], "Duplicate address");
                }

                recipientTotal += amounts[i];
            }
        }

        uint256 feeAmount = (recipientTotal * FEE_BPS) / BASIS_POINTS;
        require(msg.value == recipientTotal + feeAmount, "Wrong msg.value");

        // Send to recipients
        for (uint256 i = 0; i < len; ) {
            (bool ok, ) = recipients[i].call{value: amounts[i]}("");
            require(ok, "Recipient transfer failed");
            unchecked { ++i; }
        }

        // Send fee to treasury
        (bool feeOk, ) = treasury.call{value: feeAmount}("");
        require(feeOk, "Treasury transfer failed");

        emit SplitExecuted(
            msg.sender,
            msg.value,
            recipientTotal,
            feeAmount,
            treasury,
            0,
            recipients,
            amounts,
            block.timestamp
        );
    }

    // ─── Split Percentage ─────────────────────────────────────────────────────
    function splitPercentage(
        address[] calldata recipients,
        uint256[] calldata percentages
    ) external payable nonReentrant {
        uint256 len = recipients.length;

        require(msg.value > 0,         "No value sent");
        require(len > 0,               "No recipients");
        require(len <= MAX_RECIPIENTS, "Too many recipients");
        require(len == percentages.length, "Length mismatch");

        // Validate recipients and sum percentages
        uint256 totalPct;
        unchecked {
            for (uint256 i = 0; i < len; ++i) {
                require(recipients[i] != address(0), "Zero address");

                // Duplicate check
                for (uint256 j = 0; j < i; ++j) {
                    require(recipients[i] != recipients[j], "Duplicate address");
                }

                totalPct += percentages[i];
            }
        }

        require(totalPct == BASIS_POINTS, "Percentages must sum to 10000");

        // Calculate fee and distributable amount
        uint256 feeAmount      = (msg.value * FEE_BPS) / BASIS_POINTS;
        uint256 distributable  = msg.value - feeAmount;

        // Send to recipients
        uint256[] memory actualAmounts = new uint256[](len);
        uint256 distributed;

        for (uint256 i = 0; i < len; ) {
            uint256 amt;
            if (i == len - 1) {
                // Last recipient gets dust remainder
                amt = distributable - distributed;
            } else {
                amt = (distributable * percentages[i]) / BASIS_POINTS;
            }

            actualAmounts[i] = amt;
            (bool ok, ) = recipients[i].call{value: amt}("");
            require(ok, "Recipient transfer failed");

            unchecked {
                distributed += amt;
                ++i;
            }
        }

        // Send fee to treasury
        (bool feeOk, ) = treasury.call{value: feeAmount}("");
        require(feeOk, "Treasury transfer failed");

        emit SplitExecuted(
            msg.sender,
            msg.value,
            distributable,
            feeAmount,
            treasury,
            1,
            recipients,
            actualAmounts,
            block.timestamp
        );
    }

    // ─── Reject direct ETH sends ──────────────────────────────────────────────
    receive() external payable {
        revert("Use splitFixed or splitPercentage");
    }

    fallback() external payable {
        revert("Use splitFixed or splitPercentage");
    }
}
