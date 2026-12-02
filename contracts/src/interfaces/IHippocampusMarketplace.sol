// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

interface IHippocampusMarketplace {
    struct Listing {
        address seller;
        address nft;
        uint256 tokenId;
        address paymentToken;
        uint256 price;
        uint64 startTime;
        uint64 endTime;
        bool active;
    }

    struct Offer {
        address bidder;
        address nft;
        uint256 tokenId;
        address paymentToken;
        uint256 amount;
        uint64 expiration;
        bool active;
    }

    struct Auction {
        address seller;
        address nft;
        uint256 tokenId;
        uint256 reservePrice;
        uint64 startTime;
        uint64 endTime;
        address highestBidder;
        uint256 highestBid;
        bool settled;
    }

    event ListingCreated(uint256 indexed listingId, address indexed seller, address indexed nft, uint256 tokenId, address paymentToken, uint256 price, uint64 startTime, uint64 endTime);
    event ListingCancelled(uint256 indexed listingId);
    event ItemSold(uint256 indexed listingId, address indexed buyer, uint256 price);
    event OfferCreated(uint256 indexed offerId, address indexed bidder, address indexed nft, uint256 tokenId, address paymentToken, uint256 amount, uint64 expiration);
    event OfferCancelled(uint256 indexed offerId);
    event OfferAccepted(uint256 indexed offerId, address indexed seller, uint256 amount);
    event AuctionCreated(uint256 indexed auctionId, address indexed seller, address indexed nft, uint256 tokenId, uint256 reservePrice, uint64 startTime, uint64 endTime);
    event AuctionBid(uint256 indexed auctionId, address indexed bidder, uint256 amount);
    event AuctionSettled(uint256 indexed auctionId, address indexed winner, uint256 amount);
}
