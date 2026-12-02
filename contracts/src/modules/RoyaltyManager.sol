// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {MarketplaceStorage} from "../core/MarketplaceStorage.sol";
import {FeeMath} from "../libraries/FeeMath.sol";
import {IERC2981} from "@openzeppelin/contracts/interfaces/IERC2981.sol";

abstract contract RoyaltyManager is MarketplaceStorage {
    using FeeMath for uint256;

    function _distribute(
        address paymentToken,
        address nft,
        uint256 tokenId,
        address seller,
        uint256 total
    ) internal {
        uint256 fee = total.calculate(feeBps);
        (address royaltyReceiver, uint256 royaltyAmount) = _royaltyInfo(nft, tokenId, total);
        if (royaltyAmount > total - fee) royaltyAmount = total - fee;

        _credit(paymentToken, feeRecipient, fee);
        _credit(paymentToken, royaltyReceiver, royaltyAmount);
        _credit(paymentToken, seller, total - fee - royaltyAmount);
    }

    function _royaltyInfo(address nft, uint256 tokenId, uint256 salePrice)
        internal
        view
        returns (address receiver, uint256 amount)
    {
        try IERC2981(nft).royaltyInfo(tokenId, salePrice) returns (
            address royaltyReceiver,
            uint256 royaltyAmount
        ) {
            return (royaltyReceiver, royaltyAmount);
        } catch {
            return (address(0), 0);
        }
    }

    function _credit(address paymentToken, address account, uint256 amount) internal {
        if (account == address(0) || amount == 0) return;

        if (paymentToken == address(0)) {
            pendingWithdrawals[account] += amount;
        } else {
            pendingTokenWithdrawals[paymentToken][account] += amount;
        }
    }
}
