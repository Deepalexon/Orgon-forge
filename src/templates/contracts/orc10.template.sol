// SPDX-License-Identifier: MIT
pragma solidity ^0.5.10;

contract TokenContract {
    string public name = "CONTRACT_NAME_PLACEHOLDER";
    string public symbol = "CONTRACT_SYMBOL_PLACEHOLDER";
    uint8 public decimals = CONTRACT_DECIMALS_PLACEHOLDER;
    uint256 public totalSupply = CONTRACT_INITIAL_SUPPLY_PLACEHOLDER;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor() public {
        balanceOf[msg.sender] = totalSupply;
    }

    function transfer(address to, uint256 value) external returns (bool) {
        require(to != address(0), "ORC10: transfer to zero address");
        require(balanceOf[msg.sender] >= value, "ORC10: insufficient balance");

        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;

        emit Transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        require(spender != address(0), "ORC10: approve to zero address");

        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        require(to != address(0), "ORC10: transfer to zero address");
        require(balanceOf[from] >= value, "ORC10: insufficient balance");
        require(allowance[from][msg.sender] >= value, "ORC10: insufficient allowance");

        balanceOf[from] -= value;
        balanceOf[to] += value;
        allowance[from][msg.sender] -= value;

        emit Transfer(from, to, value);
        return true;
    }
}
