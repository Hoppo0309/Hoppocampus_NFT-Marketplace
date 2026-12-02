// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {RoyaltyManager} from "./RoyaltyManager.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

abstract contract FeeManager is RoyaltyManager {
    using SafeERC20 for IERC20;

    function setFee(uint96 newFeeBps) external onlyRole(ADMIN_ROLE) {
        if (newFeeBps > MAX_FEE_BPS) revert InvalidFee();
        feeBps = newFeeBps;
    }

    function setFeeRecipient(address recipient) external onlyRole(ADMIN_ROLE) {
        if (recipient == address(0)) revert InvalidRecipient();
        feeRecipient = recipient;
    }

    function setSupportedPaymentToken(address token, bool supported)
        external
        onlyRole(ADMIN_ROLE)
    {
        supportedPaymentToken[token] = supported;
    }

    function pause() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        _unpause();
    }

    function withdraw() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        if (amount == 0) revert InvalidPrice();
        pendingWithdrawals[msg.sender] = 0;
        (bool success,) = payable(msg.sender).call{value: amount}("");
        if (!success) revert IncorrectPayment();
    }

    function withdrawToken(address token) external nonReentrant {
        uint256 amount = pendingTokenWithdrawals[token][msg.sender];
        if (amount == 0) revert InvalidPrice();
        pendingTokenWithdrawals[token][msg.sender] = 0;
        IERC20(token).safeTransfer(msg.sender, amount);
    }
}
