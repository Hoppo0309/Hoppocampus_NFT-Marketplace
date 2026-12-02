// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {IHippocampusMarketplace} from "../interfaces/IHippocampusMarketplace.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";

abstract contract MarketplaceStorage is
    IHippocampusMarketplace,
    ReentrancyGuard,
    Pausable,
    AccessControl,
    EIP712
{
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    uint256 public constant BPS_DENOMINATOR = 10_000;
    uint256 public constant MAX_FEE_BPS = 1_000;

    uint256 public listingCount;
    uint256 public offerCount;
    uint256 public auctionCount;

    uint96 public feeBps;
    address public feeRecipient;

    mapping(uint256 => Listing) public listings;
    mapping(uint256 => Offer) public offers;
    mapping(uint256 => Auction) public auctions;
    mapping(address => bool) public supportedPaymentToken;
    mapping(address => mapping(uint256 => bool)) public nftListed;
    mapping(address => uint256) public pendingWithdrawals;
    mapping(address => mapping(address => uint256)) public pendingTokenWithdrawals;
    mapping(address => uint256) public nonces;

    bytes32 internal constant LISTING_TYPEHASH =
        keccak256(
            "ListingOrder(address seller,address nft,uint256 tokenId,address paymentToken,uint256 price,uint64 startTime,uint64 endTime,uint256 nonce)"
        );

    error InvalidPrice();
    error InvalidTime();
    error NotOwner();
    error NotApproved();
    error NotActive();
    error UnsupportedPaymentToken();
    error IncorrectPayment();
    error InsufficientBid();
    error AuctionEnded();
    error AuctionNotEnded();
    error Unauthorized();
    error InvalidSignature();
    error AlreadyListed();
    error NotListed();
    error InvalidRecipient();
    error InvalidFee();
    error SelfOffer();

    constructor(address admin, address feeRecipient_, uint96 feeBps_)
        EIP712("Hippocampus", "1")
    {
        if (admin == address(0) || feeRecipient_ == address(0)) revert InvalidRecipient();
        if (feeBps_ > MAX_FEE_BPS) revert InvalidFee();

        feeRecipient = feeRecipient_;
        feeBps = feeBps_;

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ADMIN_ROLE, admin);
        _grantRole(PAUSER_ROLE, admin);
        supportedPaymentToken[address(0)] = true;
    }

    receive() external payable {}

    function _requireOwnerAndApproval(address nft, uint256 tokenId, address seller)
        internal
        view
    {
        if (IERC721(nft).ownerOf(tokenId) != seller) revert NotOwner();
        IERC721 token = IERC721(nft);
        if (
            token.getApproved(tokenId) != address(this) &&
            !token.isApprovedForAll(seller, address(this))
        ) {
            revert NotApproved();
        }
    }
}
