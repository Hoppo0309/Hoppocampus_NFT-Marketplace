// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {RoyaltyManager} from "./RoyaltyManager.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

abstract contract OfferManager is RoyaltyManager {
    using SafeERC20 for IERC20;

    function createOffer(
        address nft,
        uint256 tokenId,
        address paymentToken,
        uint256 amount,
        uint64 expiration
    ) external payable whenNotPaused returns (uint256 offerId) {
        if (amount == 0) revert InvalidPrice();
        if (expiration <= block.timestamp) revert InvalidTime();
        if (!supportedPaymentToken[paymentToken]) revert UnsupportedPaymentToken();
        if (IERC721(nft).ownerOf(tokenId) == msg.sender) revert SelfOffer();

        if (paymentToken == address(0)) {
            if (msg.value != amount) revert IncorrectPayment();
        } else {
            if (msg.value != 0) revert IncorrectPayment();
            IERC20(paymentToken).safeTransferFrom(msg.sender, address(this), amount);
        }

        offerId = offerCount++;
        offers[offerId] = Offer({
            bidder: msg.sender,
            nft: nft,
            tokenId: tokenId,
            paymentToken: paymentToken,
            amount: amount,
            expiration: expiration,
            active: true
        });

        emit OfferCreated(
            offerId,
            msg.sender,
            nft,
            tokenId,
            paymentToken,
            amount,
            expiration
        );
    }

    function cancelOffer(uint256 offerId) external nonReentrant {
        Offer storage offer = offers[offerId];
        if (!offer.active) revert NotActive();
        if (offer.bidder != msg.sender) revert Unauthorized();

        offer.active = false;
        _credit(offer.paymentToken, offer.bidder, offer.amount);
        emit OfferCancelled(offerId);
    }

    function acceptOffer(uint256 offerId) external nonReentrant whenNotPaused {
        Offer storage offer = offers[offerId];
        if (!offer.active) revert NotActive();
        if (block.timestamp > offer.expiration) revert InvalidTime();

        if (IERC721(offer.nft).ownerOf(offer.tokenId) != msg.sender) revert NotOwner();
        _requireOwnerAndApproval(offer.nft, offer.tokenId, msg.sender);

        offer.active = false;
        _distribute(
            offer.paymentToken,
            offer.nft,
            offer.tokenId,
            msg.sender,
            offer.amount
        );
        IERC721(offer.nft).safeTransferFrom(msg.sender, offer.bidder, offer.tokenId);

        emit OfferAccepted(offerId, msg.sender, offer.amount);
    }
}
