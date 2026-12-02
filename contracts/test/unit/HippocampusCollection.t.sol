// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {Test} from "forge-std/Test.sol";
import {HippocampusCollection} from "../../src/core/HippocampusCollection.sol";

contract HippocampusCollectionTest is Test {
    HippocampusCollection collection;
    address creator = makeAddr("creator");

    function setUp() public {
        vm.prank(creator);
        collection = new HippocampusCollection(
            "Hippocampus",
            "HIPPO",
            creator,
            500,
            "ipfs://collection"
        );
    }

    function testMintStoresURIAndIncrementsTokenId() public {
        vm.prank(creator);
        uint256 tokenId = collection.mint(creator, "ipfs://token/0");

        assertEq(tokenId, 0);
        assertEq(collection.ownerOf(tokenId), creator);
        assertEq(collection.tokenURI(tokenId), "ipfs://token/0");
        assertEq(collection.nextTokenId(), 1);
    }

    function testOnlyCollectionOwnerCanMint() public {
        vm.expectRevert();
        collection.mint(creator, "ipfs://token/0");
    }
}
