// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// YDToken 合约部署到: 0x550b35496Edb51Ccf230b41b82f98A556cF28771
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract YDToken is ERC20, Ownable, ReentrancyGuard {
    // 总供应量
    uint256 public constant TOTAL_SUPPLY = 1000000 * 10 ** 18;

    // 各部分分配地址
    address public teamWallet; // 团队钱包
    address public investorWallet; // 投资人钱包
    address public airdropWallet; // 空投钱包
    address public liquidityWallet; // 流动性池钱包
    address public courseRewardWallet; // 课程奖励钱包

    // 课程管理合约地址
    address public courseContract;

    // 团队锁仓相关
    uint256 public teamLockEndTime;
    uint256 public teamReleasedAmount;
    uint256 public constant TEAM_ALLOCATION = 200000 * 10 ** 18; // 20% 团队
    uint256 public constant LOCK_DURATION = 365 days; // 锁仓1年
    uint256 public constant RELEASE_DURATION = 730 days; // 2年线性释放

    // 课程奖励相关
    uint256 public constant COURSE_REWARD_ALLOCATION = 200000 * 10 ** 18; // 20% 课程奖励分配
    uint256 public courseRewardDistributed; // 已分发的课程奖励

    // 铸币权限管理
    mapping(address => bool) public minters;

    // 事件
    event TeamTokensReleased(uint256 amount);
    event MinterAdded(address indexed minter);
    event MinterRemoved(address indexed minter);

    constructor(
        address _teamWallet,
        address _investorWallet,
        address _airdropWallet,
        address _liquidityWallet,
        address _courseRewardWallet
    ) ERC20("YD Token", "YD") Ownable(msg.sender) {
        require(_teamWallet != address(0), "Invalid team wallet");
        require(_investorWallet != address(0), "Invalid investor wallet");
        require(_airdropWallet != address(0), "Invalid airdrop wallet");
        require(_liquidityWallet != address(0), "Invalid liquidity wallet");
        require(
            _courseRewardWallet != address(0),
            "Invalid course reward wallet"
        );

        teamWallet = _teamWallet;
        investorWallet = _investorWallet;
        airdropWallet = _airdropWallet;
        liquidityWallet = _liquidityWallet;
        courseRewardWallet = _courseRewardWallet;

        teamLockEndTime = block.timestamp + LOCK_DURATION;

        // 初始分配（除了团队部分）
        _mint(_investorWallet, 150000 * 10 ** 18); // 15% 投资人
        _mint(_airdropWallet, 250000 * 10 ** 18); // 25% 学员空投奖励
        _mint(_liquidityWallet, 200000 * 10 ** 18); // 20% 流动性池
        _mint(_courseRewardWallet, 200000 * 10 ** 18); // 20% 课程奖励

        // 团队部分暂不铸造，等待锁仓期结束后逐步释放
    }

    //添加铸币权限（用于课程奖励）
    function addMinter(address _minter) external onlyOwner {
        require(_minter != address(0), "Invalid minter address");
        minters[_minter] = true;
        emit MinterAdded(_minter);
    }

    // 移除铸币权限
    function removeMinter(address _minter) external onlyOwner {
        minters[_minter] = false;
        emit MinterRemoved(_minter);
    }

    // 设置课程管理合约
    function setCourseContract(address _courseContract) external onlyOwner {
        require(_courseContract != address(0), "Invalid course contract");
        courseContract = _courseContract;
        minters[_courseContract] = true;
        emit MinterAdded(_courseContract);
    }

    // 铸币函数（仅限授权地址）
    function mint(address to, uint256 amount) external nonReentrant {
        require(minters[msg.sender], "Not authorized to mint");
        require(to != address(0), "Invalid recipient");
        require(totalSupply() + amount <= TOTAL_SUPPLY, "Exceeds total supply");

        _mint(to, amount);
    }

    // 团队代币释放函数
    function releaseTeamTokens() external nonReentrant {
        require(
            msg.sender == teamWallet || msg.sender == owner(),
            "Not authorized"
        );
        require(block.timestamp >= teamLockEndTime, "Team tokens still locked");
        require(
            teamReleasedAmount < TEAM_ALLOCATION,
            "All team tokens released"
        );

        uint256 timeElapsed = block.timestamp - teamLockEndTime;
        uint256 totalReleasable;

        if (timeElapsed >= RELEASE_DURATION) {
            // 释放期结束，释放所有剩余代币
            totalReleasable = TEAM_ALLOCATION;
        } else {
            // 线性释放：根据时间比例计算可释放数量
            totalReleasable =
                (TEAM_ALLOCATION * timeElapsed) /
                RELEASE_DURATION;
        }

        uint256 toRelease = totalReleasable - teamReleasedAmount;
        require(toRelease > 0, "No tokens to release");

        teamReleasedAmount += toRelease;
        _mint(teamWallet, toRelease);

        emit TeamTokensReleased(toRelease);
    }

    // 查询团队可释放代币数量
    function getReleasableTeamTokens() external view returns (uint256) {
        if (block.timestamp < teamLockEndTime) {
            return 0;
        }

        uint256 timeElapsed = block.timestamp - teamLockEndTime;
        uint256 totalReleasable;

        if (timeElapsed >= RELEASE_DURATION) {
            totalReleasable = TEAM_ALLOCATION;
        } else {
            totalReleasable =
                (TEAM_ALLOCATION * timeElapsed) /
                RELEASE_DURATION;
        }

        return totalReleasable - teamReleasedAmount;
    }

    // 紧急情况下的代币回收（仅限owner）
    function emergencyWithdraw(
        address token,
        uint256 amount
    ) external onlyOwner {
        require(token != address(this), "Cannot withdraw YD tokens");
        require(
            IERC20(token).balanceOf(address(this)) >= amount,
            "Insufficient balance"
        );
        IERC20(token).transfer(owner(), amount);
    }

    // 课程奖励分发函数
    function distributeCourseReward(
        address recipient,
        uint256 amount
    ) external {
        require(minters[msg.sender], "Not authorized to distribute rewards");
        require(recipient != address(0), "Invalid recipient");
        require(amount > 0, "Amount must be greater than 0");
        require(
            balanceOf(courseRewardWallet) >= amount,
            "Insufficient course reward balance"
        );
        require(
            courseRewardDistributed + amount <= COURSE_REWARD_ALLOCATION,
            "Exceeds course reward allocation"
        );

        courseRewardDistributed += amount;
        _transfer(courseRewardWallet, recipient, amount);

        emit Transfer(courseRewardWallet, recipient, amount);
    }

    // 获取剩余课程奖励额度
    function getRemainingCourseReward() external view returns (uint256) {
        return COURSE_REWARD_ALLOCATION - courseRewardDistributed;
    }

    // 查询合约信息
    function getContractInfo()
        external
        view
        returns (
            uint256 _totalSupply,
            uint256 _teamLockEndTime,
            uint256 _teamReleasedAmount,
            address _courseContract
        )
    {
        return (
            TOTAL_SUPPLY,
            teamLockEndTime,
            teamReleasedAmount,
            courseContract
        );
    }
}
