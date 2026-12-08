// SPDX-License-Identifier: MIT
pragma solidity ^0.5.10;

contract TokenContract {
    string public name = "CONTRACT_NAME_PLACEHOLDER";
    string public symbol = "CONTRACT_SYMBOL_PLACEHOLDER";
    uint8 public decimals = CONTRACT_DECIMALS_PLACEHOLDER;
    uint256 public totalSupply = CONTRACT_INITIAL_SUPPLY_PLACEHOLDER;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    address public owner;
    bool public paused;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event Paused(address account);
    event Unpaused(address account);
    event Mint(address indexed to, uint256 value);
    event Burn(address indexed from, uint256 value);

    modifier onlyOwner() {
        require(msg.sender == owner, "ORC20: caller is not the owner");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "ORC20: paused");
        _;
    }

    modifier whenPaused() {
        require(paused, "ORC20: not paused");
        _;
    }

    constructor() public {
        owner = msg.sender;
        balanceOf[msg.sender] = totalSupply;
        paused = false;
    }

    function transfer(address to, uint256 value) external whenNotPaused returns (bool) {
        require(to != address(0), "ORC20: transfer to zero address");
        require(balanceOf[msg.sender] >= value, "ORC20: insufficient balance");

        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;

        emit Transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external whenNotPaused returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external whenNotPaused returns (bool) {
        require(to != address(0), "ORC20: transfer to zero address");
        require(balanceOf[from] >= value, "ORC20: insufficient balance");
        require(allowance[from][msg.sender] >= value, "ORC20: insufficient allowance");

        balanceOf[from] -= value;
        balanceOf[to] += value;
        allowance[from][msg.sender] -= value;

        emit Transfer(from, to, value);
        return true;
    }

    function mint(address to, uint256 value) external onlyOwner whenNotPaused returns (bool) {
        require(to != address(0), "ORC20: mint to zero address");
        require(value > 0, "ORC20: mint amount must be greater than zero");

        totalSupply += value;
        balanceOf[to] += value;

        emit Mint(to, value);
        emit Transfer(address(0), to, value);
        return true;
    }

    function burn(uint256 value) external whenNotPaused returns (bool) {
        require(balanceOf[msg.sender] >= value, "ORC20: burn amount exceeds balance");
        require(value > 0, "ORC20: burn amount must be greater than zero");

        balanceOf[msg.sender] -= value;
        totalSupply -= value;

        emit Burn(msg.sender, value);
        emit Transfer(msg.sender, address(0), value);
        return true;
    }

    function pause() external onlyOwner whenNotPaused returns (bool) {
        paused = true;
        emit Paused(msg.sender);
        return true;
    }

    function unpause() external onlyOwner whenPaused returns (bool) {
        paused = false;
        emit Unpaused(msg.sender);
        return true;
    }
}
