// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {HippocampusMarketplace} from "../src/core/HippocampusMarketplace.sol";
import {HippocampusCollection} from "../src/core/HippocampusCollection.sol";
import {HippocampusFactory} from "../src/core/HippocampusFactory.sol";

interface Vm {
    function envUint(string calldata name) external returns (uint256 value);
    function addr(uint256 privateKey) external returns (address keyAddr);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

contract DeployHippocampus {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run()
        external
        returns (
            HippocampusMarketplace marketplace,
            HippocampusCollection collection,
            HippocampusFactory factory
        )
    {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        vm.startBroadcast(deployerKey);

        marketplace = new HippocampusMarketplace(deployer, deployer, 250);
        factory = new HippocampusFactory();
        collection = new HippocampusCollection(
            "Hippocampus",
            "HIPPO",
            deployer,
            500,
            "ipfs://REPLACE_WITH_COLLECTION_METADATA"
        );

        vm.stopBroadcast();
    }
}
