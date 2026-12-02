// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {RoyaltyManager} from "./RoyaltyManager.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";

abstract contract ListingManager is RoyaltyManager {
    using SafeERC20 for IERC20;

    function createListing(
        address nft,
        uint256 tokenId,
        address paymentToken,
        uint256 price,
        uint64 startTime,
        uint64 endTime
    ) external whenNotPaused returns (uint256 listingId) {
        _validateListing(nft, tokenId, paymentToken, price, startTime, endTime);
        if (nftListed[nft][tokenId]) revert AlreadyListed();

        listingId = listingCount++;
        listings[listingId] = Listing({
            seller: msg.sender,
            nft: nft,
            tokenId: tokenId,
            paymentToken: paymentToken,
            price: price,
            startTime: startTime,
            endTime: endTime,
            active: true
        });
        nftListed[nft][tokenId] = true;

        emit ListingCreated(
            listingId,
            msg.sender,
            nft,
            tokenId,
            paymentToken,
            price,
            startTime,
            endTime
        );
    }

    function cancelListing(uint256 listingId) external whenNotPaused {
        Listing storage listing = listings[listingId];
        if (!listing.active) revert NotActive();
        if (listing.seller != msg.sender && !hasRole(ADMIN_ROLE, msg.sender)) {
            revert Unauthorized();
        }

        listing.active = false;
        nftListed[listing.nft][listing.tokenId] = false;
        emit ListingCancelled(listingId);
    }

    function buy(uint256 listingId) external payable nonReentrant whenNotPaused {
        Listing storage listing = listings[listingId];
        if (!listing.active) revert NotActive();
        if (block.timestamp < listing.startTime || block.timestamp > listing.endTime) {
            revert InvalidTime();
        }
        _requireOwnerAndApproval(listing.nft, listing.tokenId, listing.seller);

        listing.active = false;
        nftListed[listing.nft][listing.tokenId] = false;

        if (listing.paymentToken == address(0)) {
            if (msg.value != listing.price) revert IncorrectPayment();
        } else {
            if (msg.value != 0) revert IncorrectPayment();
            IERC20(listing.paymentToken).safeTransferFrom(
                msg.sender,
                address(this),
                listing.price
            );
        }

        _distribute(
            listing.paymentToken,
            listing.nft,
            listing.tokenId,
            listing.seller,
            listing.price
        );
        IERC721(listing.nft).safeTransferFrom(
            listing.seller,
            msg.sender,
            listing.tokenId
        );

        emit ItemSold(listingId, msg.sender, listing.price);
    }

    function hashListing(
        address seller,
        address nft,
        uint256 tokenId,
        address paymentToken,
        uint256 price,
        uint64 startTime,
        uint64 endTime,
        uint256 nonce_
    ) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    LISTING_TYPEHASH,
                    seller,
                    nft,
                    tokenId,
                    paymentToken,
                    price,
                    startTime,
                    endTime,
                    nonce_
                )
            )
        );
    }

    function nonce(address seller) external view returns (uint256) {
        return nonces[seller];
    }

    function incrementNonce() external {
        unchecked {
            nonces[msg.sender]++;
        }
    }

    function _validateListing(
        address nft,
        uint256 tokenId,
        address paymentToken,
        uint256 price,
        uint64 startTime,
        uint64 endTime
    ) internal view {
        if (nft == address(0) || price == 0) revert InvalidPrice();
        if (!supportedPaymentToken[paymentToken]) revert UnsupportedPaymentToken();
        if (endTime <= startTime || endTime <= block.timestamp) revert InvalidTime();
        _requireOwnerAndApproval(nft, tokenId, msg.sender);
    }

}
