// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {RoyaltyManager} from "./RoyaltyManager.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";

abstract contract AuctionManager is RoyaltyManager {
    function createAuction(
        address nft,
        uint256 tokenId,
        uint256 reservePrice,
        uint64 startTime,
        uint64 endTime
    ) external whenNotPaused returns (uint256 auctionId) {
        if (reservePrice == 0) revert InvalidPrice();
        if (endTime <= startTime || endTime <= block.timestamp) revert InvalidTime();
        _requireOwnerAndApproval(nft, tokenId, msg.sender);

        auctionId = auctionCount++;
        auctions[auctionId] = Auction({
            seller: msg.sender,
            nft: nft,
            tokenId: tokenId,
            reservePrice: reservePrice,
            startTime: startTime,
            endTime: endTime,
            highestBidder: address(0),
            highestBid: 0,
            settled: false
        });

        emit AuctionCreated(
            auctionId,
            msg.sender,
            nft,
            tokenId,
            reservePrice,
            startTime,
            endTime
        );
    }

    function bid(uint256 auctionId) external payable nonReentrant whenNotPaused {
        Auction storage auction = auctions[auctionId];
        if (auction.settled) revert NotActive();
        if (block.timestamp < auction.startTime || block.timestamp >= auction.endTime) {
            revert AuctionEnded();
        }
        if (msg.value < auction.reservePrice || msg.value <= auction.highestBid) {
            revert InsufficientBid();
        }

        if (auction.highestBidder != address(0)) {
            pendingWithdrawals[auction.highestBidder] += auction.highestBid;
        }
        auction.highestBidder = msg.sender;
        auction.highestBid = msg.value;

        emit AuctionBid(auctionId, msg.sender, msg.value);
    }

    function settleAuction(uint256 auctionId) external nonReentrant whenNotPaused {
        Auction storage auction = auctions[auctionId];
        if (auction.settled) revert NotActive();
        if (block.timestamp < auction.endTime) revert AuctionNotEnded();

        auction.settled = true;
        if (auction.highestBidder == address(0)) {
            emit AuctionSettled(auctionId, address(0), 0);
            return;
        }

        _requireOwnerAndApproval(auction.nft, auction.tokenId, auction.seller);
        _distribute(
            address(0),
            auction.nft,
            auction.tokenId,
            auction.seller,
            auction.highestBid
        );
        IERC721(auction.nft).safeTransferFrom(
            auction.seller,
            auction.highestBidder,
            auction.tokenId
        );

        emit AuctionSettled(auctionId, auction.highestBidder, auction.highestBid);
    }
}
