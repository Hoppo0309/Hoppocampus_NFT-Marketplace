// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {Test} from "forge-std/Test.sol";
import {HippocampusMarketplace} from "../../src/core/HippocampusMarketplace.sol";
import {HippocampusCollection} from "../../src/core/HippocampusCollection.sol";
import {MockERC20} from "../../src/mocks/MockERC20.sol";

contract HippocampusMarketplaceTest is Test {
    HippocampusMarketplace marketplace;
    HippocampusCollection collection;

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address feeRecipient = makeAddr("fee");

    function setUp() public {
        marketplace = new HippocampusMarketplace(address(this), feeRecipient, 250);
        collection = new HippocampusCollection(
            "Hippocampus",
            "HIPPO",
            address(this),
            500,
            "ipfs://collection"
        );
        collection.mint(alice, "ipfs://nft/0");
        vm.deal(alice, 10 ether);
        vm.deal(bob, 10 ether);
    }

    function testMintAndOwnership() public {
        assertEq(collection.ownerOf(0), alice);
        assertEq(collection.tokenURI(0), "ipfs://nft/0");
    }

    function testCreateListingAndBuy() public {
        vm.startPrank(alice);
        collection.approve(address(marketplace), 0);
        uint256 listingId = marketplace.createListing(
            address(collection), 0, address(0), 1 ether, uint64(block.timestamp), uint64(block.timestamp + 1 days)
        );
        vm.stopPrank();

        uint256 beforeBob = bob.balance;
        vm.prank(bob);
        marketplace.buy{value: 1 ether}(listingId);

        assertEq(collection.ownerOf(0), bob);
        assertEq(bob.balance, beforeBob - 1 ether);
        assertGt(marketplace.pendingWithdrawals(alice), 0);
    }

    function testOfferCanBeAccepted() public {
        vm.prank(bob);
        uint256 offerId = marketplace.createOffer{value: 2 ether}(
            address(collection), 0, address(0), 2 ether, uint64(block.timestamp + 1 days)
        );

        vm.prank(alice);
        collection.approve(address(marketplace), 0);

        vm.prank(alice);
        marketplace.acceptOffer(offerId);

        assertEq(collection.ownerOf(0), bob);
        assertEq(marketplace.pendingWithdrawals(alice), 1.85 ether);
    }

    function testAuction() public {
        vm.prank(alice);
        collection.approve(address(marketplace), 0);

        vm.prank(alice);
        uint256 auctionId = marketplace.createAuction(
            address(collection), 0, 1 ether, uint64(block.timestamp), uint64(block.timestamp + 1 days)
        );

        vm.prank(bob);
        marketplace.bid{value: 2 ether}(auctionId);

        vm.warp(block.timestamp + 1 days + 1);

        marketplace.settleAuction(auctionId);

        assertEq(collection.ownerOf(0), bob);
        assertEq(marketplace.pendingWithdrawals(alice), 1.85 ether);
    }

    function testCancelOfferRefunds() public {
        vm.prank(bob);
        uint256 offerId = marketplace.createOffer{value: 1 ether}(
            address(collection), 0, address(0), 1 ether, uint64(block.timestamp + 1 days)
        );

        uint256 before = marketplace.pendingWithdrawals(bob);
        vm.prank(bob);
        marketplace.cancelOffer(offerId);

        assertEq(marketplace.pendingWithdrawals(bob), before + 1 ether);
    }

    function testERC20OfferWithdrawalUsesTokenBalance() public {
        MockERC20 token = new MockERC20();
        token.mint(bob, 2 ether);
        marketplace.setSupportedPaymentToken(address(token), true);

        vm.startPrank(bob);
        token.approve(address(marketplace), 2 ether);
        uint256 offerId = marketplace.createOffer(
            address(collection),
            0,
            address(token),
            2 ether,
            uint64(block.timestamp + 1 days)
        );
        vm.stopPrank();

        vm.prank(alice);
        collection.approve(address(marketplace), 0);
        vm.prank(alice);
        marketplace.acceptOffer(offerId);

        assertEq(marketplace.pendingTokenWithdrawals(address(token), alice), 1.85 ether);
        vm.prank(alice);
        marketplace.withdrawToken(address(token));
        assertEq(token.balanceOf(alice), 1.85 ether);
        assertEq(marketplace.pendingTokenWithdrawals(address(token), alice), 0);
    }
}
