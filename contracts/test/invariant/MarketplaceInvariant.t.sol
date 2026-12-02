// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {StdInvariant} from "forge-std/StdInvariant.sol";
import {Test} from "forge-std/Test.sol";
import {HippocampusMarketplace} from "../../src/core/HippocampusMarketplace.sol";

contract FeeConfigHandler {
    HippocampusMarketplace private immutable marketplace;

    constructor(HippocampusMarketplace marketplace_) {
        marketplace = marketplace_;
    }

    function setFee(uint96 requestedFee) external {
        uint96 fee = uint96(uint256(requestedFee) % (marketplace.MAX_FEE_BPS() + 1));
        marketplace.setFee(fee);
    }
}

contract MarketplaceInvariantTest is StdInvariant, Test {
    HippocampusMarketplace private marketplace;
    FeeConfigHandler private handler;

    function setUp() public {
        marketplace = new HippocampusMarketplace(address(this), address(this), 250);
        handler = new FeeConfigHandler(marketplace);
        marketplace.grantRole(marketplace.ADMIN_ROLE(), address(handler));
        targetContract(address(handler));
    }

    function invariant_FeeNeverExceedsMaximum() public view {
        assertLe(marketplace.feeBps(), marketplace.MAX_FEE_BPS());
    }
}
