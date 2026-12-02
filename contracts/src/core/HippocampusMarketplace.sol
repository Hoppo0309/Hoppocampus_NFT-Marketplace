// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {MarketplaceStorage} from "./MarketplaceStorage.sol";
import {ListingManager} from "../modules/ListingManager.sol";
import {OfferManager} from "../modules/OfferManager.sol";
import {AuctionManager} from "../modules/AuctionManager.sol";
import {FeeManager} from "../modules/FeeManager.sol";

contract HippocampusMarketplace is
    ListingManager,
    OfferManager,
    AuctionManager,
    FeeManager
{
    constructor(address admin, address feeRecipient_, uint96 feeBps_)
        MarketplaceStorage(admin, feeRecipient_, feeBps_)
    {}
}
