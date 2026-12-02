// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

library FeeMath {
    uint256 internal constant BPS_DENOMINATOR = 10_000;

    function calculate(uint256 amount, uint96 feeBps) internal pure returns (uint256) {
        return (amount * feeBps) / BPS_DENOMINATOR;
    }
}
