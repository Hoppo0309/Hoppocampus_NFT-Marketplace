// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {Test} from "forge-std/Test.sol";
import {HippocampusFactory} from "../../src/core/HippocampusFactory.sol";
import {HippocampusCollection} from "../../src/core/HippocampusCollection.sol";

contract HippocampusFactoryTest is Test {
    HippocampusFactory private factory;
    address private creator = makeAddr("creator");

    function setUp() public {
        factory = new HippocampusFactory();
    }

    function testCreatedCollectionIsOwnedByCreator() public {
        vm.prank(creator);
        address collectionAddress = factory.createCollection(
            "Hippocampus Art",
            "HIPART",
            creator,
            500,
            "ipfs://collection-metadata"
        );

        HippocampusCollection collection = HippocampusCollection(collectionAddress);
        assertEq(collection.owner(), creator);
        assertEq(collection.name(), "Hippocampus Art");
        assertEq(collection.symbol(), "HIPART");
        assertEq(collection.contractURI(), "ipfs://collection-metadata");
    }
}
