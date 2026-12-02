// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {HippocampusCollection} from "./HippocampusCollection.sol";

contract HippocampusFactory {
    event CollectionCreated(
        address indexed creator,
        address indexed collection,
        string name,
        string symbol,
        string contractURI
    );

    function createCollection(
        string calldata name_,
        string calldata symbol_,
        address royaltyReceiver,
        uint96 royaltyFeeNumerator,
        string calldata contractMetadataURI
    ) external returns (address collection) {
        require(bytes(name_).length > 0, "Empty collection name");
        require(bytes(symbol_).length > 0, "Empty collection symbol");
        require(royaltyReceiver != address(0), "Invalid royalty receiver");

        HippocampusCollection deployed = new HippocampusCollection(
            name_,
            symbol_,
            royaltyReceiver,
            royaltyFeeNumerator,
            contractMetadataURI
        );
        deployed.transferOwnership(msg.sender);
        collection = address(deployed);

        emit CollectionCreated(
            msg.sender,
            collection,
            name_,
            symbol_,
            contractMetadataURI
        );
    }
}
