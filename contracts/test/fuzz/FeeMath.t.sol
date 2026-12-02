// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import {Test} from "forge-std/Test.sol";
import {FeeMath} from "../../src/libraries/FeeMath.sol";

contract FeeMathHarness {
    function calculate(uint256 amount, uint96 feeBps) external pure returns (uint256) {
        return FeeMath.calculate(amount, feeBps);
    }
}

contract FeeMathFuzzTest is Test {
    FeeMathHarness private harness;

    function setUp() public {
        harness = new FeeMathHarness();
    }

    function testFuzzFeeStaysWithinAmount(uint256 amount, uint96 feeBps) public view {
        amount = bound(amount, 0, type(uint128).max);
        feeBps = uint96(bound(feeBps, 0, 1_000));

        assertLe(harness.calculate(amount, feeBps), amount);
    }
}
