// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// Course 合约部署到: 0x239Aafb468cf8AE8faD87E69D992906E1B6a35B0

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

// YDToken接口定义
interface IYDToken is IERC20 {
    function mint(address to, uint256 amount) external;
    function distributeCourseReward(address recipient, uint256 amount) external;
    function getRemainingCourseReward() external view returns (uint256);
}

/**
 * @title Simple Course Management Contract
 * @dev 简化的课程管理合约，只处理课程ID关联和YD币交易
 */
contract Course is Ownable, ReentrancyGuard {
    // YD代币合约接口（包含铸币功能）
    IYDToken public immutable ydToken;

    // 课程ID => 作者地址
    mapping(string => address) public courseAuthors;

    // 课程ID => 价格
    mapping(string => uint256) public coursePrices;

    // 用户地址 => 课程ID => 是否已购买
    mapping(address => mapping(string => bool)) public userPurchases;

    // 用户地址 => 授权地址 => 授权金额 (ERC20 approve功能)
    mapping(address => mapping(address => uint256)) public allowances;

    // 作者地址 => 待提取收益
    mapping(address => uint256) public authorPendingRewards;

    // 用户地址 => 课程ID => 是否已完成并领取奖励
    mapping(address => mapping(string => bool)) public userCompletions;

    // 固定奖励金额
    uint256 public constant COURSE_REWARD = 10 * 10 ** 18; // 固定奖励10 YD代币

    // 事件定义
    event CourseCreated(
        string indexed courseId,
        address indexed author,
        uint256 price
    );

    // 课程购买
    event CoursePurchased(
        string indexed courseId,
        address indexed buyer,
        address indexed author,
        uint256 price
    );

    // 作者收益提取
    event AuthorRewardWithdrawn(address indexed author, uint256 amount);

    // 课程完成奖励发放
    event CourseCompleted(
        string indexed courseId,
        address indexed user,
        uint256 rewardAmount
    );

    // ERC20标准事件
    event Approval(
        address indexed owner,
        address indexed spender,
        uint256 value
    );
    event Transfer(address indexed from, address indexed to, uint256 value);

    constructor(address _ydToken) Ownable(msg.sender) {
        require(_ydToken != address(0), "Invalid YD token address");
        // 初始化YD代币合约接口
        ydToken = IYDToken(_ydToken);
    }

    /**
     * @dev 获取课程完成奖励金额（固定10 YD代币）
     * @return 奖励金额
     */
    function getCurrentRewardAmount() public pure returns (uint256) {
        return COURSE_REWARD;
    }

    /**
     * @dev 创建新课程
     * @param price 课程价格(YD代币)
     * @return courseId 新创建的课程ID
     */
    function createCourse(
        uint256 price,
        string memory _courseId
    ) external returns (string memory) {
        require(price > 0, "Price must be greater than 0");
        require(
            bytes(_courseId).length > 0,
            "Course ID must be greater than 0"
        );

        courseAuthors[_courseId] = msg.sender;
        coursePrices[_courseId] = price;
        // 不再手动设置奖励金额，使用时间驱动的减半机制

        emit CourseCreated(_courseId, msg.sender, price);
        return _courseId;
    }

    /**
     * @dev 购买课程
     * @param courseId 课程ID
     */
    function purchaseCourse(string memory courseId) external nonReentrant {
        // 检查课程是否存在
        require(courseAuthors[courseId] != address(0), "Course does not exist");
        // 检查用户是否已购买
        require(!userPurchases[msg.sender][courseId], "Already purchased");
        require(
            courseAuthors[courseId] != msg.sender,
            "Cannot purchase own course"
        );

        uint256 price = coursePrices[courseId];
        address author = courseAuthors[courseId];

        // 转移YD代币到合约
        require(
            ydToken.transferFrom(msg.sender, address(this), price),
            "YD token transfer failed"
        );

        // 记录用户购买
        userPurchases[msg.sender][courseId] = true;
        // 累计作者收益
        authorPendingRewards[author] += price;

        emit CoursePurchased(courseId, msg.sender, author, price);
    }

    /**
     * @dev 作者提取收益
     */
    function withdrawAuthorRewards() external nonReentrant {
        uint256 pendingRewards = authorPendingRewards[msg.sender];
        require(pendingRewards > 0, "No pending rewards");

        authorPendingRewards[msg.sender] = 0;

        require(
            ydToken.transfer(msg.sender, pendingRewards),
            "YD token transfer failed"
        );

        emit AuthorRewardWithdrawn(msg.sender, pendingRewards);
    }

    /**
     * @dev 完成课程并领取奖励
     * @param courseId 课程ID
     */
    function completeCourse(string memory courseId) external nonReentrant {
        // 检查课程是否存在
        require(courseAuthors[courseId] != address(0), "Course does not exist");
        // 检查用户是否已购买课程
        require(
            userPurchases[msg.sender][courseId],
            "Must purchase course first"
        );
        // 检查用户是否已完成课程
        require(
            !userCompletions[msg.sender][courseId],
            "Course already completed"
        );

        // 使用固定奖励金额
        uint256 rewardAmount = COURSE_REWARD;

        // 标记课程为已完成
        userCompletions[msg.sender][courseId] = true;

        // 如果有奖励，则从课程奖励池分发YD代币给用户
        if (rewardAmount > 0) {
            // 检查课程奖励池是否有足够余额
            require(
                ydToken.getRemainingCourseReward() >= rewardAmount,
                "Insufficient course reward pool balance"
            );

            ydToken.distributeCourseReward(msg.sender, rewardAmount);
            emit CourseCompleted(courseId, msg.sender, rewardAmount);
        } else {
            emit CourseCompleted(courseId, msg.sender, 0);
        }
    }

    /**
     * @dev 检查用户是否已购买课程
     * @param user 用户地址
     * @param courseId 课程ID
     * @return 是否已购买
     */
    function hasPurchased(
        address user,
        string memory courseId
    ) external view returns (bool) {
        return userPurchases[user][courseId];
    }

    /**
     * @dev 获取课程作者
     * @param courseId 课程ID
     * @return 作者地址
     */
    function getCourseAuthor(
        string memory courseId
    ) external view returns (address) {
        return courseAuthors[courseId];
    }

    /**
     * @dev 获取课程价格
     * @param courseId 课程ID
     * @return 课程价格
     */
    function getCoursePrice(
        string memory courseId
    ) external view returns (uint256) {
        return coursePrices[courseId];
    }

    /**
     * @dev 获取作者待提取收益
     * @param author 作者地址
     * @return 待提取收益金额
     */
    function getAuthorPendingRewards(
        address author
    ) external view returns (uint256) {
        return authorPendingRewards[author];
    }

    /**
     * @dev 检查用户是否已完成课程
     * @param user 用户地址
     * @param courseId 课程ID
     * @return 是否已完成
     */
    function hasCompleted(
        address user,
        string memory courseId
    ) external view returns (bool) {
        return userCompletions[user][courseId];
    }

    /**
     * @dev 获取课程完成奖励金额（固定奖励）
     * @return 奖励金额
     */
    function getCourseReward() external pure returns (uint256) {
        return COURSE_REWARD;
    }

    /**
     * @dev 授权指定地址使用指定数量的YD代币
     * @param spender 被授权地址
     * @param amount 授权金额
     * @return 是否成功
     */
    function approve(address spender, uint256 amount) external returns (bool) {
        allowances[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    /**
     * @dev 从指定地址转移YD代币到另一个地址
     * @param from 发送方地址
     * @param to 接收方地址
     * @param amount 转移金额
     * @return 是否成功
     */
    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) external returns (bool) {
        require(
            allowances[from][msg.sender] >= amount,
            "Insufficient allowance"
        );

        allowances[from][msg.sender] -= amount;

        require(
            ydToken.transferFrom(from, to, amount),
            "YD token transfer failed"
        );

        emit Transfer(from, to, amount);
        return true;
    }

    /**
     * @dev 查询授权金额
     * @param owner 授权方地址
     * @param spender 被授权方地址
     * @return 授权金额
     */
    function allowance(
        address owner,
        address spender
    ) external view returns (uint256) {
        return allowances[owner][spender];
    }
}
